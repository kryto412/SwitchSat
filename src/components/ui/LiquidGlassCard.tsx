import { cn } from "@/lib/utils";

interface LiquidGlassCardProps {
  children: React.ReactNode;
  className?: string;
  variant?: "light" | "dark";
  /** @deprecated Kept for call-site compatibility; cards no longer tilt. */
  tilt?: boolean;
  /** @deprecated Kept for call-site compatibility; cards no longer float. */
  floatSlot?: 1 | 2 | 3;
}

/** A panel on the dark stage: one surface step up, hairline edge, no motion. */
export function LiquidGlassCard({ children, className = "", variant = "light" }: LiquidGlassCardProps) {
  return (
    <div
      className={cn(
        variant === "dark" ? "liquid-glass-dark" : "liquid-glass",
        "rounded-2xl p-6",
        className
      )}
    >
      {children}
    </div>
  );
}
