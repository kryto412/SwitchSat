"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState<string>(
    token ? "Verifying your email address..." : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error ?? "Verification link is invalid or expired.");
        } else {
          setStatus("success");
          setMessage(
            `Your email (${data.email}) is verified! You can now start full-length adaptive exams.`
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Network error verifying your email.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="liquid-glass w-full max-w-md rounded-[32px] p-8 text-center">
      <div className="flex flex-col items-center">
        <SwitchPrepLogo size="lg" />
        <div className="mt-6">
          {status === "loading" && (
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-blue-600" />
          )}
          {status === "success" && (
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          )}
          {status === "error" && (
            <XCircle className="mx-auto h-10 w-10 text-red-600" />
          )}
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          {status === "loading"
            ? "Verifying Email"
            : status === "success"
            ? "Email Verified"
            : "Verification Failed"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>

        <div className="mt-6 flex flex-col gap-3 w-full">
          <Link
            href="/dashboard"
            className="w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/login"
            className="text-sm font-semibold text-blue-700 hover:underline"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackdrop />
      <Suspense fallback={null}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
