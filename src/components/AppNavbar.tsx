"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  BookOpen,
  LayoutDashboard,
  Target,
  AlertTriangle,
  LogOut,
} from "lucide-react";
import { SwitchPrepLogo, SwitchPrepWordmark } from "@/components/SwitchPrepLogo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Button, Glass } from "glisse";
import { cn } from "@/lib/utils";
import { GlassLink } from "@/components/ui/GlassLink";

export function AppNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/practice", label: "Practice hub", icon: Target },
    { href: "/mistakes", label: "Mistake bank", icon: AlertTriangle },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <Glass className="mx-auto max-w-7xl" style={{ borderRadius: 20 }}>
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <SwitchPrepLogo size="md" />
            <SwitchPrepWordmark className="hidden sm:inline-flex" />
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <GlassLink key={item.href} href={item.href} variant={isActive ? "filled" : "glass"} size="md" icon={<Icon />}>{item.label}</GlassLink>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher />
          {session?.user ? (
            <>
              <div className="hidden text-right xl:block">
                <p className="text-sm font-medium text-white">
                  {session.user.name}
                </p>
                <p className="text-xs capitalize text-zinc-500">{String(session.user.role ?? "").toLowerCase()}</p>
              </div>
              <Button onClick={() => signOut({ callbackUrl: "/login" })} aria-label="Sign out" icon={<LogOut />}><span className="hidden whitespace-nowrap lg:inline">Sign out</span></Button>
            </>
          ) : (
            <GlassLink href="/login" variant="filled" size="md" icon={<BookOpen />}>Sign in</GlassLink>
          )}
        </div>
      </div>

      {session?.user && (
        <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] border-t border-white/10 px-4 py-2 md:hidden">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <GlassLink key={item.href} href={item.href} variant={isActive ? "filled" : "glass"} size="sm" className="shrink-0" icon={<Icon />}>{item.label}</GlassLink>
            );
          })}
        </div>
      )}
      </Glass>
    </header>
  );
}
