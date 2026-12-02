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
import { Glass } from "glisse";
import { cn } from "@/lib/utils";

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
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-center gap-3">
            <SwitchPrepLogo size="md" />
            <span className="text-base font-medium text-white">
              SwitchPrep <span className="text-zinc-500">SAT</span>
            </span>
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
                    "spring-pill flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium",
                    isActive
                      ? "bg-white text-black"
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
                <p className="text-sm font-medium text-white">
                  {session.user.name}
                </p>
                <p className="text-xs capitalize text-zinc-500">{String(session.user.role ?? "").toLowerCase()}</p>
              </div>
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="spring-pill flex h-9 items-center gap-2 rounded-full border border-white/10 px-4 text-sm font-medium text-zinc-300 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="spring-pill flex h-9 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black hover:bg-zinc-200"
            >
              <BookOpen className="h-4 w-4" />
              Sign in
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
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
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
      </Glass>
    </header>
  );
}
