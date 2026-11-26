import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { hashToken } from "@/lib/email";

const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6).max(100),
});

export const POST = withApiHandler("/api/auth/reset-password", async (req) => {
  const { token, password } = await parseJsonBody(req, resetSchema);
  const tokenHash = hashToken(token.trim());

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await prisma.passwordResetToken.delete({ where: { id: record.id } });
    }
    throw new ApiError(
      "INVALID_OR_EXPIRED_TOKEN",
      "This password reset link is invalid or has expired.",
      400
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: record.email },
    select: { id: true, emailVerified: true, isBanned: true },
  });

  if (!user) {
    throw new ApiError("USER_NOT_FOUND", "Account not found.", 404);
  }

  if (user.isBanned) {
    throw new ApiError(
      "ACCOUNT_SUSPENDED",
      "Your account has been suspended.",
      403
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerified: user.emailVerified ?? new Date(),
      },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { email: record.email },
    }),
  ]);

  return apiSuccess({ reset: true });
});
