"use client";

import { Suspense, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";
import { Button, Glass, Input } from "glisse";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === "AccountSuspended"
      ? "Your account has been suspended. Contact support for assistance."
      : urlError === "GoogleEmailNotVerified"
      ? "Your Google account email is not verified."
      : urlError === "AdminLocalOnly"
      ? "Admin accounts cannot be accessed via Google OAuth or remote devices."
      : null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/providers-status")
      .then((r) => r.json())
      .then((d) => {
        if (d.google) setGoogleEnabled(true);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackdrop />

      <Glass className="w-full max-w-md rounded-2xl p-8">
        <div className="flex flex-col items-center text-center">
          <SwitchPrepLogo size="lg" />
          <h1 className="mt-4 text-2xl font-bold text-white">
            Sign in to SwitchPrep SAT
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Digital SAT mock exam &amp; adaptive training
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-zinc-300">
              Email address
            </label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              size="lg"
              value={email}
              onValueChange={setEmail}
              placeholder="student@satprep.com"
              className="mt-1.5"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-semibold text-zinc-300">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-white hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              size="lg"
              value={password}
              onValueChange={setPassword}
              placeholder="••••••••"
              className="mt-1.5"
            />
          </div>

          <Button type="submit" variant="filled" size="lg" loading={loading} className="w-full">
            Sign in
          </Button>

          {googleEnabled && (
            <Button
              type="button"
              size="lg"
              disabled={loading}
              onClick={async () => {
                try {
                  await signIn("google", { callbackUrl: "/dashboard" });
                } catch {
                  setError(
                    "Google sign-in is temporarily unavailable. Please use email and password."
                  );
                }
              }}
              className="w-full"
              icon={
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              }
            >
              Continue with Google
            </Button>
          )}
        </form>

        <p className="mt-6 text-center text-sm text-zinc-400">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-white hover:underline">
            Register
          </Link>
        </p>
      </Glass>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormContent />
    </Suspense>
  );
}
