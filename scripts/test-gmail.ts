import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

// Match Next.js precedence: .env first, then .env.local overrides
loadEnvFile(path.resolve(process.cwd(), ".env"));
loadEnvFile(path.resolve(process.cwd(), ".env.local"));

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  return `${local[0]}***@${domain}`;
}

async function tryPort(
  gmailUser: string,
  gmailPass: string,
  port: 465 | 587,
  recipient: string
) {
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: gmailUser, pass: gmailPass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  console.log(`Testing smtp.gmail.com:${port} (secure=${port === 465})...`);
  await transporter.verify();
  console.log(`SMTP handshake verified on port ${port}!`);

  const testCode = "482910";
  const info = await transporter.sendMail({
    from: `"SwitchPrep SAT" <${gmailUser}>`,
    to: recipient,
    subject: `Your SwitchPrep SAT verification code: ${testCode}`,
    text: `SwitchPrep SAT diagnostic test code: ${testCode}`,
  });
  console.log(`SUCCESS: messageId=${info.messageId} accepted=${JSON.stringify(info.accepted)}`);
}

async function main() {
  const gmailUser = process.env.GMAIL_USER?.trim() ?? "";
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim() ?? "";
  const resendKey = process.env.RESEND_API_KEY?.trim() ?? "";

  const provider =
    gmailUser && gmailPass
      ? "GMAIL_SMTP"
      : resendKey
      ? "RESEND"
      : "CONSOLE_FALLBACK";

  console.log("Detected email provider:", provider);
  console.log(
    "GMAIL_USER:",
    gmailUser ? maskEmail(gmailUser) : "(empty)"
  );
  console.log(
    "GMAIL_APP_PASSWORD length:",
    gmailPass.length,
    gmailPass.length === 16 ? "(valid 16-char length)" : "(expected 16 chars)"
  );

  if (provider !== "GMAIL_SMTP") {
    console.log(
      "FIX: Set GMAIL_USER and a 16-character Google App Password (GMAIL_APP_PASSWORD) in .env to enable live Gmail delivery."
    );
    return;
  }

  const recipient = process.argv[2]?.trim() || gmailUser;
  try {
    await tryPort(gmailUser, gmailPass, 465, recipient);
  } catch (err) {
    const e = err as { code?: string; responseCode?: number; response?: string; message?: string };
    console.error(`Port 465 failed: code=${e.code} responseCode=${e.responseCode} message=${e.message}`);
    if (e.code === "ETIMEDOUT" || e.code === "ECONNECTION" || e.code === "ESOCKET") {
      try {
        await tryPort(gmailUser, gmailPass, 587, recipient);
      } catch (err587) {
        const e2 = err587 as { code?: string; responseCode?: number; response?: string; message?: string };
        console.error(`Port 587 failed: code=${e2.code} responseCode=${e2.responseCode} message=${e2.message}`);
        process.exit(1);
      }
    } else {
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
