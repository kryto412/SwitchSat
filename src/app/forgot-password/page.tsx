"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSentMessage(null);
    setDevResetUrl(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to process request.");
      } else {
        setSentMessage(data.message);
        if (data.devResetUrl) setDevResetUrl(data.devResetUrl);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackdrop />
      <div className="liquid-glass w-full max-w-md rounded-[32px] p-8">
        <div className="flex flex-col items-center text-center">
          <SwitchPrepLogo size="lg" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Forgot your password?
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter your email and we&apos;ll send a 1-hour reset link.
          </p>
        </div>

        {sentMessage ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-sm text-emerald-800">
              <MailCheck className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
              {sentMessage}
            </div>
            {devResetUrl && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-900 break-all">
                <p className="font-semibold mb-1">Dev Reset Link:</p>
                <Link href={devResetUrl} className="underline text-blue-700">
                  {devResetUrl}
                </Link>
              </div>
            )}
            <Link
              href="/login"
              className="block w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@satprep.com"
                className="mt-1.5 w-full rounded-2xl border border-slate-300/80 bg-white/85 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Reset Link
            </button>

            <p className="text-center text-sm text-slate-600">
              Remembered your password?{" "}
              <Link href="/login" className="font-semibold text-blue-700 hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
