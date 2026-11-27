import dotenv from "dotenv";
dotenv.config();
dotenv.config({ path: ".env.local" });

import nodemailer from "nodemailer";

async function verifySmtp() {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();

  console.log("=== Gmail SMTP Verification ===");
  console.log("GMAIL_USER configured:", Boolean(gmailUser), gmailUser ? `${gmailUser.slice(0, 3)}***@${gmailUser.split("@")[1] ?? ""}` : "MISSING");
  console.log("GMAIL_APP_PASSWORD configured:", Boolean(gmailPass), gmailPass ? `Length: ${gmailPass.length}` : "MISSING");

  if (!gmailUser || !gmailPass) {
    console.error("\nRESULT: MISSING_ENV");
    console.error("GMAIL_USER and/or GMAIL_APP_PASSWORD are not set in .env or .env.local.");
    process.exit(1);
  }

  // Test Port 465 SSL
  console.log("\n1. Testing Port 465 (SSL)...");
  const transporter465 = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: gmailUser, pass: gmailPass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter465.verify();
    console.log("✓ Port 465 verify() SUCCESSFUL");
    
    // Send test email
    console.log("\n2. Sending test code to GMAIL_USER via Port 465...");
    const info = await transporter465.sendMail({
      from: `"SwitchPrep SAT Test" <${gmailUser}>`,
      replyTo: gmailUser,
      to: gmailUser,
      subject: "SwitchPrep SAT Live SMTP Verification Test",
      text: "This is a live test of SwitchPrep SAT Gmail verification code delivery.",
      html: "<p>This is a live test of <strong>SwitchPrep SAT</strong> Gmail verification code delivery.</p>",
    });
    console.log(`\nRESULT: SUCCESS`);
    console.log(`messageId: ${info.messageId}`);
    process.exit(0);
  } catch (err465: any) {
    console.warn(`! Port 465 failed: [${err465.code || err465.responseCode}] ${err465.message}`);

    // If auth error, no point in port fallback
    if (err465.responseCode === 535 || err465.code === "EAUTH") {
      console.error("\nRESULT: 535_EAUTH");
      console.error("Google rejected the Gmail App Password. Check credentials.");
      process.exit(2);
    }

    // Fallback to Port 587 STARTTLS
    console.log("\n3. Testing Port 587 (STARTTLS fallback)...");
    const transporter587 = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: gmailUser, pass: gmailPass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    try {
      await transporter587.verify();
      console.log("✓ Port 587 verify() SUCCESSFUL");

      const info587 = await transporter587.sendMail({
        from: `"SwitchPrep SAT Test" <${gmailUser}>`,
        replyTo: gmailUser,
        to: gmailUser,
        subject: "SwitchPrep SAT Live SMTP Verification Test (Port 587)",
        text: "This is a live test of SwitchPrep SAT Gmail verification code delivery via Port 587.",
        html: "<p>This is a live test of <strong>SwitchPrep SAT</strong> Gmail verification code delivery via Port 587.</p>",
      });
      console.log(`\nRESULT: SUCCESS (via port 587 fallback)`);
      console.log(`messageId: ${info587.messageId}`);
      process.exit(0);
    } catch (err587: any) {
      console.error(`\nRESULT: ${err587.code ?? "SMTP_ERROR"}`);
      console.error(`Port 587 also failed: [${err587.code || err587.responseCode}] ${err587.message}`);
      process.exit(3);
    }
  }
}

verifySmtp();
