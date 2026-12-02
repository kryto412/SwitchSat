import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The SwitchPrep mark: an "S" drawn as a bent toggle switch. The lower end is
 * the switch knob (a ring); the upper end shoots off as an arrow, up and right.
 * Stroked with a gradient that follows the colour mode (silver, navy, cyan or
 * purple); generated images use the violet → cyan brand stops. The
 * neon and violet modes add a glow through the .brand-glow class.
 * Geometry is shared with the generated favicon / link-preview images.
 */
export const MARK = {
  viewBox: "0 0 48 48",
  s: "M33 13.5C29.5 9 15 9 15 17.5C15 25.5 33 22.5 33 31C33 39 22 40.5 17.5 37",
  arrow: "M33 13.5L41 5.5M34.5 5.5H41V12",
  knob: { cx: 13.5, cy: 36, r: 5 },
  stroke: 5.5,
  stops: ["#8b5cf6", "#3b82f6", "#22d3ee"] as const,
  gradient: { x1: 12, y1: 40, x2: 41, y2: 6 },
};

/** Standalone SVG markup, for places that need a string (generated images). */
export function markSvgMarkup(size: number, knobFill = "#000") {
  const g = MARK.gradient;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${MARK.viewBox}" fill="none">
<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">
<stop offset="0" stop-color="${MARK.stops[0]}"/><stop offset="0.5" stop-color="${MARK.stops[1]}"/><stop offset="1" stop-color="${MARK.stops[2]}"/></linearGradient></defs>
<g stroke="url(#g)" stroke-linecap="round" stroke-linejoin="round">
<path d="${MARK.s}" stroke-width="${MARK.stroke}"/>
<path d="${MARK.arrow}" stroke-width="${MARK.stroke * 0.72}"/>
<circle cx="${MARK.knob.cx}" cy="${MARK.knob.cy}" r="${MARK.knob.r}" fill="${knobFill}" stroke-width="${MARK.stroke * 0.62}"/>
</g></svg>`;
}

export function SwitchPrepMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const g = MARK.gradient;
  return (
    <svg viewBox={MARK.viewBox} fill="none" aria-hidden className={cn("brand-glow", className)}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
          {/* Colours follow the mode (--logo-a/b/c in globals.css); brand stops as fallback. */}
          <stop offset="0" style={{ stopColor: `var(--logo-a, ${MARK.stops[0]})` }} />
          <stop offset="0.5" style={{ stopColor: `var(--logo-b, ${MARK.stops[1]})` }} />
          <stop offset="1" style={{ stopColor: `var(--logo-c, ${MARK.stops[2]})` }} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeLinecap="round" strokeLinejoin="round">
        <path d={MARK.s} strokeWidth={MARK.stroke} />
        <path d={MARK.arrow} strokeWidth={MARK.stroke * 0.72} />
        {/* knob: filled with the page colour so it reads as a ring over the S */}
        <circle
          {...MARK.knob}
          className="fill-black"
          strokeWidth={MARK.stroke * 0.62}
        />
      </g>
    </svg>
  );
}

interface SwitchPrepLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SwitchPrepLogo({ size = "md", className }: SwitchPrepLogoProps) {
  const dims = size === "sm" ? "h-6 w-6" : size === "lg" ? "h-10 w-10" : "h-7 w-7";
  return <SwitchPrepMark className={cn("shrink-0", dims, className)} />;
}

/** Wordmark: "Switch" in the text colour; "Prep" and the "SAT" tag in the mode's logo accent. */
export function SwitchPrepWordmark({
  size = "md",
  showSat = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showSat?: boolean;
  className?: string;
}) {
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-[15px]";
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", text, className)}>
      <span>
        <span className="text-white">Switch</span>
        <span className="text-logo">Prep</span>
      </span>
      {showSat && (
        <span className="rounded-full border border-logo/40 bg-logo/10 px-1.5 py-px text-[0.68em] font-semibold leading-tight text-logo">
          SAT
        </span>
      )}
    </span>
  );
}
