export const runtime = "nodejs";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  generateRawToken,
  hashToken,
  sendPasswordResetEmail,
} from "@/lib/email";

const forgotSchema = z.object({
  email: z.string().email(),
});

export const POST = withApiHandler(
  "/api/auth/forgot-password",
  async (req) => {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const rl = await checkRateLimit({
      key: `forgot-password:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Too many password reset requests. Please try again later.",
        429
      );
    }

    const { email: rawEmail } = await parseJsonBody(req, forgotSchema);
    const email = rawEmail.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, isBanned: true },
    });

    let devUrl: string | undefined;
    if (user && !user.isBanned) {
      const rawToken = generateRawToken();
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { email } }),
        prisma.passwordResetToken.create({
          data: {
            email,
            tokenHash,
            expiresAt,
          },
        }),
      ]);

      const emailResult = await sendPasswordResetEmail(email, rawToken);
      devUrl = emailResult.devUrl;
    }

    return apiSuccess({
      message:
        "If an account exists with that email, a password reset link has been sent.",
      ...(devUrl ? { devResetUrl: devUrl } : {}),
    });
  }
);
