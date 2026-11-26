import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { sendVerificationCodeEmail } from "@/lib/email";

const OTP_TTL_MS = 10 * 60 * 1000;
export const MAX_OTP_ATTEMPTS = 5;

function getOtpSecret(): string {
  return process.env.AUTH_SECRET || "dev-switchprep-otp-secret";
}

export function generateSixDigitCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtpCode(email: string, code: string): string {
  const normalized = `${email.toLowerCase().trim()}:${code.trim()}`;
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(normalized)
    .digest("hex");
}

export function verifyOtpHash(
  storedHash: string,
  email: string,
  candidateCode: string
): boolean {
  const candidateHash = hashOtpCode(email, candidateCode);
  const a = Buffer.from(storedHash, "hex");
  const b = Buffer.from(candidateHash, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function issueVerificationCode(
  email: string,
  name?: string | null
): Promise<{ delivered: boolean }> {
  const normalizedEmail = email.toLowerCase().trim();
  const code = generateSixDigitCode();
  const tokenHash = hashOtpCode(normalizedEmail, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({
      where: { email: normalizedEmail },
    }),
    prisma.emailVerificationToken.create({
      data: {
        email: normalizedEmail,
        tokenHash,
        attempts: 0,
        expiresAt,
      },
    }),
  ]);

  return sendVerificationCodeEmail(
    normalizedEmail,
    name ?? "Student",
    code
  );
}

export async function verifyOtpCodeForEmail(
  rawEmail: string,
  rawCode: string
): Promise<{ success: true }> {
  const email = rawEmail.toLowerCase().trim();
  const code = rawCode.trim();

  const record = await prisma.emailVerificationToken.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } });
    }
    throw new ApiError(
      "CODE_EXPIRED",
      "This code has expired. Please request a new code.",
      400
    );
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await prisma.emailVerificationToken.delete({ where: { id: record.id } });
    throw new ApiError(
      "TOO_MANY_ATTEMPTS",
      "Too many incorrect attempts. Please request a new code.",
      429
    );
  }

  const isMatch = verifyOtpHash(record.tokenHash, email, code);
  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    await prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { attempts: nextAttempts },
    });

    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } });
      throw new ApiError(
        "TOO_MANY_ATTEMPTS",
        "Too many incorrect attempts. Please request a new code.",
        429
      );
    }

    throw new ApiError(
      "INVALID_CODE",
      "Incorrect verification code.",
      400,
      { attemptsRemaining: MAX_OTP_ATTEMPTS - nextAttempts }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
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
      where: { email },
    }),
  ]);

  return { success: true };
}
