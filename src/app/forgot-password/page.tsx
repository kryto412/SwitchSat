"use client";

import { useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";
import { Button, Glass, Input } from "glisse";
import { GlassLink } from "@/components/ui/GlassLink";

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
      <Glass className="w-full max-w-md rounded-2xl p-8">
        <div className="flex flex-col items-center text-center">
          <SwitchPrepLogo size="lg" />
          <h1 className="mt-4 text-2xl font-bold text-white">
            Forgot your password?
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Enter your email and we&apos;ll send a 1-hour reset link.
          </p>
        </div>

        {sentMessage ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <MailCheck className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
              {sentMessage}
            </div>
            {devResetUrl && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300 break-all">
                <p className="font-semibold mb-1">Dev reset link:</p>
                <Link href={devResetUrl} className="underline text-white">
                  {devResetUrl}
                </Link>
              </div>
            )}
            <GlassLink href="/login" variant="filled" size="lg" className="w-full">Return to sign in</GlassLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-semibold text-zinc-300">
                Email address
              </label>
              <Input id="forgot-email" autoComplete="email" spellCheck={false} type="email" required value={email} placeholder="student@satprep.com" onValueChange={setEmail} size="lg" className="mt-1.5 w-full" />
            </div>

            <Button type="submit" disabled={loading} variant="filled" size="lg" className="w-full" loading={loading}>Send reset link</Button>

            <p className="text-center text-sm text-zinc-400">
              Remembered your password?{" "}
              <Link href="/login" className="font-semibold text-white hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </Glass>
    </div>
  );
}
