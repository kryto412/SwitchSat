"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, UserRound } from "lucide-react";
import { Button } from "glisse";
import { GlassLink } from "@/components/ui/GlassLink";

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
    <div className="mt-10 flex flex-wrap items-center gap-3">
      <GlassLink href="/register" variant="filled" size="lg">Start a free mock
         <ArrowRight className="h-4 w-4" /></GlassLink>
      <Button type="button" onClick={handleGuestLogin} disabled={guestLoading} size="lg" loading={guestLoading} icon={<UserRound />}>Continue as guest</Button>
    </div>
  );
}
