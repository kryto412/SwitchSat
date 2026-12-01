import crypto from "crypto";
import nodemailer from "nodemailer";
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
  return process.env.EMAIL_FROM || "SwitchPrep SAT <no-reply@switchprep.local>";
}

export function isEmailDeliveryConfigured(): boolean {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  return Boolean((gmailUser && gmailPass) || resendKey);
}

function createGmailTransporter(
  gmailUser: string,
  gmailPass: string,
  port: 465 | 587
) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: gmailUser, pass: gmailPass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

async function sendViaGmailSmtp(params: {
  gmailUser: string;
  gmailPass: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  const mailOptions = {
    from: `"SwitchPrep SAT" <${params.gmailUser}>`,
    replyTo: params.gmailUser,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  };

  try {
    const transporter465 = createGmailTransporter(
      params.gmailUser,
      params.gmailPass,
      465
    );
    const info = await transporter465.sendMail(mailOptions);
    console.log(
      `[EMAIL][GMAIL_SMTP:465] Sent to=${params.to} messageId=${info.messageId} accepted=${JSON.stringify(info.accepted)}`
    );
    return info;
  } catch (err) {
    const smtpErr = err as {
      code?: string;
      responseCode?: number;
      response?: string;
      message?: string;
    };

    const isTimeoutOrConn =
      smtpErr.code === "ETIMEDOUT" ||
      smtpErr.code === "ECONNECTION" ||
      smtpErr.code === "ECONNREFUSED" ||
      smtpErr.code === "ESOCKET";

    if (isTimeoutOrConn) {
      console.warn(
        `[EMAIL][GMAIL_SMTP:465] Connection error (${smtpErr.code}), retrying on port 587 STARTTLS...`
      );
      try {
        const transporter587 = createGmailTransporter(
          params.gmailUser,
          params.gmailPass,
          587
        );
        const info = await transporter587.sendMail(mailOptions);
        console.log(
          `[EMAIL][GMAIL_SMTP:587] Sent to=${params.to} messageId=${info.messageId} accepted=${JSON.stringify(info.accepted)}`
        );
        return info;
      } catch (err587) {
        const e2 = err587 as {
          code?: string;
          responseCode?: number;
          response?: string;
          message?: string;
        };
        console.error("[EMAIL][GMAIL_SMTP:587] Failed:", {
          code: e2.code,
          responseCode: e2.responseCode,
          response: e2.response,
          message: e2.message,
        });
        throw new Error(
          `Gmail SMTP delivery failed (${e2.code ?? e2.responseCode ?? "SMTP_ERROR"}): ${e2.message ?? "Unknown error"}`
        );
      }
    }

    console.error("[EMAIL][GMAIL_SMTP:465] Failed:", {
      code: smtpErr.code,
      responseCode: smtpErr.responseCode,
      response: smtpErr.response,
      message: smtpErr.message,
    });
    throw new Error(
      `Gmail SMTP delivery failed (${smtpErr.code ?? smtpErr.responseCode ?? "SMTP_ERROR"}): ${smtpErr.message ?? "Unknown error"}`
    );
  }
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  devBannerLines: string[];
  devUrl?: string;
}): Promise<{ delivered: boolean; devUrl?: string }> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  // Priority 1: Gmail SMTP via Nodemailer
  if (gmailUser && gmailPass) {
    await sendViaGmailSmtp({
      gmailUser,
      gmailPass,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { delivered: true };
  }

  // Priority 2: Resend
  if (resendKey) {
    const resend = new Resend(resendKey);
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

  // Priority 3: Dev Console Fallback
  if (process.env.NODE_ENV !== "production") {
    console.log("\n╔══════════════════════════════════════════════════════════╗");
    console.log(`║ [DEV EMAIL] To: ${params.to}`);
    console.log(`║ [DEV EMAIL] Subject: ${params.subject}`);
    for (const line of params.devBannerLines) {
      console.log(`║ ${line}`);
    }
    console.log("╚══════════════════════════════════════════════════════════╝\n");
    return { delivered: true, ...(params.devUrl ? { devUrl: params.devUrl } : {}) };
  }

  console.warn(
    `[EMAIL] No email provider configured (GMAIL_USER/GMAIL_APP_PASSWORD or RESEND_API_KEY); skipped "${params.subject}" to ${params.to}`
  );
  return { delivered: false };
}

export async function sendPasswordResetEmail(
  email: string,
  rawToken: string
): Promise<{ delivered: boolean; devUrl?: string }> {
  const resetUrl = `${getBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
  return sendTransactionalEmail({
    to: email,
    subject: "Reset your SwitchPrep SAT password",
    devUrl: resetUrl,
    devBannerLines: [`Reset URL: ${resetUrl}`],
    text: `Reset your SwitchPrep SAT password using this link (valid for 1 hour): ${resetUrl}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; color: #0b1f3a;">Reset your password</h2>
        <p style="color: #475569; line-height: 1.6;">
          We received a request to reset your SwitchPrep SAT password. This link expires in 1 hour. If you did not request this, you can safely ignore this email.
        </p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #0b1f3a; color: #ffffff; padding: 12px 20px; border-radius: 9999px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748b; font-size: 13px;">Or copy this link: ${resetUrl}</p>
      </div>
    `,
  });
}
