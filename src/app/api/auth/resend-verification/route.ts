export const runtime = "nodejs";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { issueVerificationCode } from "@/lib/otp";

const resendSchema = z.object({
  email: z.string().email().optional(),
});

export const POST = withApiHandler(
  "/api/auth/resend-verification",
  async (req) => {
    const body = await parseJsonBody(req, resendSchema).catch(() => ({
      email: undefined,
    }));

    const session = await auth();
    const rawEmail = body.email ?? session?.user?.email;

    if (!rawEmail) {
      throw new ApiError("EMAIL_REQUIRED", "Email address is required.", 400);
    }

    const email = rawEmail.toLowerCase().trim();

    // 60-second cooldown based on latest token createdAt
    const latestToken = await prisma.emailVerificationToken.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    if (latestToken) {
      const elapsedSec = Math.floor(
        (Date.now() - latestToken.createdAt.getTime()) / 1000
      );
      if (elapsedSec < 60) {
        const retryAfterSeconds = 60 - elapsedSec;
        throw new ApiError(
          "RATE_LIMITED",
          `Please wait ${retryAfterSeconds}s before requesting a new code.`,
          429,
          { retryAfterSeconds }
        );
      }
    }

    const hourlyRl = await checkRateLimit({
      key: `resend-otp-hour:${email}`,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });

    if (!hourlyRl.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Hourly verification code limit reached. Please try again later.",
        429
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, emailVerified: true, isBanned: true },
    });

    let delivered = true;
    if (user && !user.emailVerified && !user.isBanned) {
      const res = await issueVerificationCode(user.email, user.name);
      delivered = res.delivered;
      if (!delivered && process.env.NODE_ENV === "production") {
        throw new ApiError(
          "EMAIL_DELIVERY_FAILED",
          "Verification email could not be delivered. Please check the email address or contact support.",
          502
        );
      }
    }

    return apiSuccess({ success: true, sent: delivered, emailDelivered: delivered });
  }
);
