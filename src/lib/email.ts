import crypto from "crypto";
import { Resend } from "resend";

export function generateRawToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getBaseUrl(): string {
  return (
    process.env.NEXTAUTH_URL ||
    process.env.AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function getEmailFrom(): string {
  return process.env.EMAIL_FROM || "SwitchPrep SAT <onboarding@resend.dev>";
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  actionUrl: string;
}): Promise<{ delivered: boolean; devUrl?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.log("\n==================================================");
      console.log(`[DEV EMAIL] To: ${params.to}`);
      console.log(`[DEV EMAIL] Subject: ${params.subject}`);
      console.log(`[DEV EMAIL] Action URL: ${params.actionUrl}`);
      console.log("==================================================\n");
      return { delivered: true, devUrl: params.actionUrl };
    }
    console.warn(`[EMAIL] RESEND_API_KEY is not configured; skipped sending "${params.subject}" to ${params.to}`);
    return { delivered: false };
  }

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from: getEmailFrom(),
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
  });

  if (result.error) {
    throw new Error(`Resend email delivery failed: ${result.error.message}`);
  }

  return { delivered: true };
}

export async function sendVerificationEmail(
  email: string,
  rawToken: string
): Promise<{ delivered: boolean; devUrl?: string }> {
  const verifyUrl = `${getBaseUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`;
  return sendTransactionalEmail({
    to: email,
    subject: "Verify your SwitchPrep SAT email",
    actionUrl: verifyUrl,
    text: `Welcome to SwitchPrep SAT! Verify your email address by opening this link (valid for 24 hours): ${verifyUrl}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; color: #0f172a;">Verify your SwitchPrep SAT account</h2>
        <p style="color: #475569; line-height: 1.6;">
          Click the button below to verify your email address and unlock full-length adaptive Digital SAT practice exams. This link expires in 24 hours.
        </p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 20px; border-radius: 9999px; text-decoration: none; font-weight: 600;">
            Verify Email Address
          </a>
        </p>
        <p style="color: #64748b; font-size: 13px;">Or copy this link: ${verifyUrl}</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  rawToken: string
): Promise<{ delivered: boolean; devUrl?: string }> {
  const resetUrl = `${getBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
  return sendTransactionalEmail({
    to: email,
    subject: "Reset your SwitchPrep SAT password",
    actionUrl: resetUrl,
    text: `Reset your SwitchPrep SAT password using this link (valid for 1 hour): ${resetUrl}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; color: #0f172a;">Reset your password</h2>
        <p style="color: #475569; line-height: 1.6;">
          We received a request to reset your SwitchPrep SAT password. This link expires in 1 hour. If you did not request this, you can safely ignore this email.
        </p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 20px; border-radius: 9999px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748b; font-size: 13px;">Or copy this link: ${resetUrl}</p>
      </div>
    `,
  });
}
