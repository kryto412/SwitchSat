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
import { SwitchPrepLogo } from "@/components/SwitchPrepLogo";
import { cn } from "@/lib/utils";

export function AppNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/practice", label: "Practice Hub", icon: Target },
    { href: "/mistakes", label: "Mistake Bank", icon: AlertTriangle },
  ];

  return (
    <header className="liquid-glass sticky top-0 z-40 rounded-none border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <SwitchPrepLogo size="md" />
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                SwitchPrep
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                SAT
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "spring-pill flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
                    isActive
                      ? "bg-white text-black shadow-sm"
                      : "text-zinc-400 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {session?.user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-white">
                  {session.user.name}
                </p>
                <p className="text-xs text-zinc-400">{session.user.role}</p>
              </div>
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="spring-pill flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/80 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="spring-pill flex items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
            >
              <BookOpen className="h-4 w-4" />
              Sign In
            </Link>
          )}
        </div>
      </div>

      {session?.user && (
        <div className="flex items-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-2 md:hidden">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
                  isActive
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:bg-white/10"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
