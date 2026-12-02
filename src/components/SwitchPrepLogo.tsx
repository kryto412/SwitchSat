import { cn } from "@/lib/utils";

interface SwitchPrepLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * The SwitchPrep mark: a ring holding two opposite quarter blades with rounded
 * inner corners; the dark space between them curves into an "S".
 * Drawn in currentColor so it sits on any surface.
 * Path data is shared with the generated favicon/social images (brand-image.tsx).
 */
export const MARK_RING = { cx: 16, cy: 16, r: 13.5, strokeWidth: 2.5 };
export const MARK_BLADES = [
  "M17.25 4.82A11.25 11.25 0 0 1 27.18 14.75H20.25A3 3 0 0 1 17.25 11.75Z",
  "M14.75 27.18A11.25 11.25 0 0 1 4.82 17.25H11.75A3 3 0 0 1 14.75 20.25Z",
];

export function SwitchPrepMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={className}>
      <circle
        cx={MARK_RING.cx}
        cy={MARK_RING.cy}
        r={MARK_RING.r}
        stroke="currentColor"
        strokeWidth={MARK_RING.strokeWidth}
      />
      {MARK_BLADES.map((d) => (
        <path key={d} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}

export function SwitchPrepLogo({ size = "md", className }: SwitchPrepLogoProps) {
  const dims = size === "sm" ? "h-6 w-6" : size === "lg" ? "h-10 w-10" : "h-7 w-7";
  return <SwitchPrepMark className={cn("shrink-0 text-zinc-100", dims, className)} />;
}
