"use client";

import { useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";
import { Button, Glass, Input } from "glisse";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (res?.error) {
      setLoading(false);
      setError("Invalid admin credentials.");
      return;
    }

    const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
    const session = await sessionRes.json();

    if (session?.user?.role !== "ADMIN") {
      await signOut({ redirect: false });
      setLoading(false);
      setError("Access denied: Administrator privileges required.");
      return;
    }

    setLoading(false);
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <AmbientBackdrop dark />

      <Glass className="w-full max-w-md rounded-2xl p-8 text-white">
        <div className="flex flex-col items-center text-center">
          <SwitchPrepLogo size="lg" />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-zinc-300">
            <Lock className="h-3 w-3" />
            Restricted area
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
            Admin portal sign in
          </h1>
          <p className="mt-1 text-xs text-zinc-600">
            SwitchPrep SAT content management system
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold text-zinc-600">
              Admin email
            </label>
            <Input id="admin-email" autoComplete="username" spellCheck={false} type="email" required value={email} placeholder="admin@satprep.com" onValueChange={setEmail} size="lg" className="mt-1.5 w-full" />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-zinc-600">
              Password
            </label>
            <Input id="admin-password" autoComplete="current-password" type="password" required value={password} placeholder="••••••••" onValueChange={setPassword} size="lg" className="mt-1.5 w-full" />
          </div>

          <Button type="submit" disabled={loading} variant="filled" size="lg" className="w-full" loading={loading}>Unlock Admin CMS</Button>
        </form>
      </Glass>
    </div>
  );
}
