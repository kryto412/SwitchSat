"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileUp,
  History,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_TABS = [
  { href: "/admin", label: "Question Bank", icon: BookOpen, exact: true },
  { href: "/admin/import", label: "Bulk Import", icon: FileUp },
  { href: "/admin/attempts", label: "Attempts", icon: ClipboardCheck },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/calibration", label: "Calibration", icon: Activity },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: History },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="liquid-glass rounded-[24px] p-2">
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Admin sections">
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors",
                active
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-700 hover:bg-white/70 hover:text-slate-950"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
