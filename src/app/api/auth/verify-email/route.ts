import { prisma } from "@/lib/prisma";
import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { hashToken } from "@/lib/email";

export const GET = withApiHandler("/api/auth/verify-email", async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get("token")?.trim();
  if (!token) {
    throw new ApiError("INVALID_TOKEN", "Verification token is required.", 400);
  }

  const tokenHash = hashToken(token);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } });
    }
    throw new ApiError(
      "INVALID_OR_EXPIRED_TOKEN",
      "This verification link is invalid or has expired.",
      400
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: record.email },
    select: { id: true, email: true, emailVerified: true },
  });

  if (!user) {
    throw new ApiError("USER_NOT_FOUND", "Account not found.", 404);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: user.emailVerified ?? new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({
      where: { email: record.email },
    }),
  ]);

  return apiSuccess({ verified: true, email: user.email });
});
