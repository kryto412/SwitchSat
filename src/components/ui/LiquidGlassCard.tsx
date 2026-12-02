import { Glass } from "glisse";
import { cn } from "@/lib/utils";

interface LiquidGlassCardProps {
  children: React.ReactNode;
  className?: string;
  /** @deprecated Both variants are now the same glisse glass. */
  variant?: "light" | "dark";
  /** @deprecated Kept for call-site compatibility; cards no longer tilt. */
  tilt?: boolean;
  /** @deprecated Kept for call-site compatibility; cards no longer float. */
  floatSlot?: 1 | 2 | 3;
}

/** A panel of glisse Liquid Glass over the page's stage backdrop. */
export function LiquidGlassCard({ children, className = "" }: LiquidGlassCardProps) {
  return <Glass className={cn("rounded-2xl p-6", className)}>{children}</Glass>;
}
