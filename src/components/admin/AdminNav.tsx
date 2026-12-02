"use client";

import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileUp,
  History,
  MessageSquareWarning,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Glass } from "glisse";
import { GlassLink } from "@/components/ui/GlassLink";

const ADMIN_TABS = [
  { href: "/admin", label: "Question bank", icon: BookOpen, exact: true },
  { href: "/admin/import", label: "Bulk import", icon: FileUp },
  { href: "/admin/attempts", label: "Attempts", icon: ClipboardCheck },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/calibration", label: "Calibration", icon: Activity },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquareWarning },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/audit-logs", label: "Audit logs", icon: History },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <Glass className="rounded-2xl p-2">
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Admin sections">
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <GlassLink key={tab.href} href={tab.href} variant={active ? "filled" : "glass"} size="sm" icon={<Icon />}>{tab.label}</GlassLink>
          );
        })}
      </nav>
    </Glass>
  );
}
