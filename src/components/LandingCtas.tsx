"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, Loader2, UserRound } from "lucide-react";

export function LandingCtas() {
  const router = useRouter();
  const [guestLoading, setGuestLoading] = useState(false);

  async function handleGuestLogin() {
    setGuestLoading(true);
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (!res.ok) {
        router.push("/register");
        return;
      }
      const { email, secret } = await res.json();
      const login = await signIn("credentials", {
        email,
        password: secret,
        redirect: false,
      });
      if (login?.error) {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      router.push("/register");
    } finally {
      setGuestLoading(false);
    }
  }

  return (
    <div className="mt-10 flex flex-wrap items-center gap-4">
      <Link
        href="/register"
        className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black transition hover:bg-zinc-200"
      >
        Start Free Mock
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
      <button
        type="button"
        onClick={handleGuestLogin}
        disabled={guestLoading}
        className="inline-flex items-center gap-2 rounded-full border border-white/20 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/5 disabled:opacity-60"
      >
        {guestLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserRound className="h-4 w-4" />
        )}
        Continue as Guest
      </button>
    </div>
  );
}
