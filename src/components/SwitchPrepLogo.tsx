import { cn } from "@/lib/utils";

interface SwitchPrepLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SwitchPrepLogo({ size = "md", className }: SwitchPrepLogoProps) {
  const dims =
    size === "sm"
      ? "h-8 w-8 rounded-xl"
      : size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : "h-10 w-10 rounded-2xl";

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 text-white shadow-md",
        dims,
        className
      )}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[62%] w-[62%]"
      >
        {/* Outer toggle pill */}
        <rect
          x="3"
          y="8.5"
          width="26"
          height="15"
          rx="7.5"
          stroke="currentColor"
          strokeWidth="2.4"
        />
        {/* Active switch knob on the right with subtle spark */}
        <circle cx="21.5" cy="16" r="4.5" fill="currentColor" />
        {/* Adaptive upward arrow / spark accent on left */}
        <path
          d="M8.5 16H13.5M11.5 13.5L14 16L11.5 18.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
