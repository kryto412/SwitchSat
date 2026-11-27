export const runtime = "nodejs";

import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyOtpCodeForEmail } from "@/lib/otp";

const verifyCodeSchema = z.object({
  email: z.string().email(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Verification code must be exactly 6 digits."),
});

export const POST = withApiHandler("/api/auth/verify-code", async (req) => {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const { email, code } = await parseJsonBody(req, verifyCodeSchema);
  const normalizedEmail = email.toLowerCase().trim();

  const rl = await checkRateLimit({
    key: `verify-code:${ip}:${normalizedEmail}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });

  if (!rl.allowed) {
    throw new ApiError(
      "RATE_LIMITED",
      "Too many verification attempts. Please try again later.",
      429
    );
  }

  const result = await verifyOtpCodeForEmail(normalizedEmail, code);
  return apiSuccess(result);
});
