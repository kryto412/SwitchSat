import { prisma } from "@/lib/prisma";
import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guards";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  generateRawToken,
  hashToken,
  sendVerificationEmail,
} from "@/lib/email";

export const POST = withApiHandler(
  "/api/auth/resend-verification",
  async () => {
    const user = await requireAuth();

    if (user.emailVerified) {
      return apiSuccess({ alreadyVerified: true, sent: false });
    }

    const rl = await checkRateLimit({
      key: `resend-verification:${user.id}`,
      limit: 1,
      windowMs: 60 * 1000,
    });
    if (!rl.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Please wait 60 seconds before requesting another verification email.",
        429
      );
    }

    const rawToken = generateRawToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.emailVerificationToken.deleteMany({
        where: { email: user.email },
      }),
      prisma.emailVerificationToken.create({
        data: {
          email: user.email,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    const emailResult = await sendVerificationEmail(user.email, rawToken);

    return apiSuccess({
      sent: emailResult.delivered,
      ...(emailResult.devUrl ? { devVerificationUrl: emailResult.devUrl } : {}),
    });
  }
);
