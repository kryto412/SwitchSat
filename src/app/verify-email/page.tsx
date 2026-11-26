"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2, Loader2, Mail, RefreshCw } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";

function VerifyEmailOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, update } = useSession();

  const paramEmail = searchParams.get("email")?.trim() ?? "";
  const legacyToken = searchParams.get("token")?.trim() ?? "";
  const effectiveEmail = (paramEmail || session?.user?.email || "").trim().toLowerCase();

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(paramEmail ? 60 : 0);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const lastSubmittedCode = useRef<string | null>(null);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  // Legacy token link fallback if someone clicks an older verification link
  useEffect(() => {
    if (!legacyToken) return;
    setSubmitting(true);
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(legacyToken)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Verification link is invalid or expired.");
        } else {
          setVerified(true);
          await update();
          setTimeout(() => router.push("/dashboard?verified=1"), 1200);
        }
      })
      .catch(() => setError("Network error verifying your email."))
      .finally(() => setSubmitting(false));
  }, [legacyToken, router, update]);

  const submitCode = useCallback(
    async (codeStr: string) => {
      if (!effectiveEmail) {
        setError("Email address is missing. Please register or sign in again.");
        return;
      }
      if (!/^\d{6}$/.test(codeStr)) {
        setError("Please enter all 6 digits.");
        return;
      }
      if (submitting || verified) return;
      if (lastSubmittedCode.current === codeStr) return;

      lastSubmittedCode.current = codeStr;
      setSubmitting(true);
      setError(null);
      setInfoMsg(null);

      try {
        const res = await fetch("/api/auth/verify-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: effectiveEmail, code: codeStr }),
        });
        const data = await res.json();

        if (!res.ok) {
          const remaining = data.details?.attemptsRemaining;
          const baseMsg = data.error ?? "Verification failed.";
          setError(
            typeof remaining === "number"
              ? `${baseMsg} (${remaining} attempt${remaining === 1 ? "" : "s"} remaining)`
              : baseMsg
          );
          lastSubmittedCode.current = null;
          return;
        }

        setVerified(true);
        await update();
        router.push("/dashboard?verified=1");
        router.refresh();
      } catch {
        setError("Network error verifying code. Please try again.");
        lastSubmittedCode.current = null;
      } finally {
        setSubmitting(false);
      }
    },
    [effectiveEmail, router, submitting, update, verified]
  );

  // Auto-submit when all 6 digits are filled
  useEffect(() => {
    const joined = digits.join("");
    if (joined.length === 6 && /^\d{6}$/.test(joined)) {
      submitCode(joined);
    }
  }, [digits, submitCode]);

  function handleDigitChange(index: number, rawVal: string) {
    const cleaned = rawVal.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      lastSubmittedCode.current = null;
      return;
    }

    // Handle multi-digit paste or autofill into a single input
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) {
        next[i] = chars[i] ?? "";
      }
      setDigits(next);
      const focusIdx = Math.min(5, chars.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    lastSubmittedCode.current = null;
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
        lastSubmittedCode.current = null;
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        lastSubmittedCode.current = null;
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    lastSubmittedCode.current = null;
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  }

  async function handleResendCode() {
    if (!effectiveEmail || cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: effectiveEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.details?.retryAfterSeconds) {
          setCooldown(data.details.retryAfterSeconds);
        }
        setError(data.error ?? "Unable to resend code right now.");
      } else if (data.emailDelivered === false) {
        setError(
          "Email delivery is currently unavailable on this server. Please use Continue as Guest on the home page or contact support."
        );
      } else {
        setCooldown(60);
        setDigits(["", "", "", "", "", ""]);
        lastSubmittedCode.current = null;
        setInfoMsg("A new 6-digit verification code has been sent to your email.");
        inputRefs.current[0]?.focus();
      }
    } catch {
      setError("Network error sending verification code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="liquid-glass w-full max-w-md rounded-[32px] p-8 text-center">
      <div className="flex flex-col items-center">
        <SwitchPrepLogo size="lg" />

        <div className="mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-700">
          {verified ? (
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          ) : (
            <Mail className="h-7 w-7" />
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold text-blue-950">
          {verified ? "Email Verified!" : "Check your email"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {verified
            ? "Redirecting you to your SwitchPrep SAT dashboard..."
            : effectiveEmail
            ? `We sent a 6-digit verification code to ${effectiveEmail}`
            : "Enter the 6-digit verification code sent to your email"}
        </p>
      </div>

      {!verified && !legacyToken && (
        <div className="mt-6 space-y-5">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-sm text-emerald-800">
              {infoMsg}
            </div>
          )}

          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete={idx === 0 ? "one-time-code" : "off"}
                aria-label={`Verification digit ${idx + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onPaste={handlePaste}
                className="h-12 w-11 sm:h-14 sm:w-12 rounded-2xl border border-slate-300/90 bg-white/90 text-center font-mono text-xl font-bold text-blue-950 shadow-sm transition-all focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
              />
            ))}
          </div>

          <button
            type="button"
            disabled={submitting || digits.join("").length !== 6}
            onClick={() => submitCode(digits.join(""))}
            className="spring-pill flex w-full items-center justify-center gap-2 rounded-full bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify Account
          </button>

          <div className="pt-1 text-xs text-slate-600">
            {effectiveEmail && (
              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={handleResendCode}
                className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {!resending && cooldown === 0 && <RefreshCw className="h-3.5 w-3.5" />}
                {cooldown > 0
                  ? `Didn't get the code? Resend in ${cooldown}s`
                  : paramEmail
                  ? "Didn't get the code? Resend code"
                  : "Send Verification Code"}
              </button>
            )}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link href="/dashboard" className="font-semibold text-blue-700 hover:underline">
          Go to Dashboard
        </Link>
      </p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackdrop />
      <Suspense fallback={null}>
        <VerifyEmailOtpContent />
      </Suspense>
    </div>
  );
}
