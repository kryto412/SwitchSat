export const runtime = "nodejs";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { isDisposableEmail } from "@/lib/disposable-emails";
import { issueVerificationCode } from "@/lib/otp";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(100),
  targetScore: z.number().int().min(400).max(1600).optional(),
});

export const POST = withApiHandler("/api/auth/register", async (req) => {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await checkRateLimit({
    key: `register:${ip}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    throw new ApiError(
      "RATE_LIMITED",
      "Too many registration attempts. Please try again later.",
      429
    );
  }

  const body = await parseJsonBody(req, registerSchema);
  const email = body.email.toLowerCase().trim();

  if (isDisposableEmail(email)) {
    throw new ApiError(
      "DISPOSABLE_EMAIL",
      "Disposable or temporary email addresses are not permitted.",
      400
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(
      "EMAIL_EXISTS",
      "An account with this email already exists.",
      409
    );
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await prisma.user.create({
    data: {
      name: body.name.trim(),
      email,
      passwordHash,
      role: "STUDENT",
      targetScore: body.targetScore ?? 1400,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      targetScore: true,
    },
  });

  const emailResult = await issueVerificationCode(user.email, user.name);

  if (emailResult.delivered === false && process.env.NODE_ENV === "production") {
    throw new ApiError(
      "EMAIL_DELIVERY_FAILED",
      "Account created, but verification email could not be sent. Please click Resend Code or contact support.",
      502
    );
  }

  return apiSuccess(
    {
      success: true,
      requiresVerification: true,
      emailDelivered: emailResult.delivered,
      email: user.email,
      user,
    },
    201
  );
});
