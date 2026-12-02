"use client";

import { useEffect, useState } from "react";
import { Menu } from "glisse";
import { Check, Monitor, Moon, Sparkles, Sun, Zap, type LucideIcon } from "lucide-react";
import {
  DEFAULT_THEME,
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  applyMode,
  isThemeChoice,
  resolveMode,
  type ThemeChoice,
} from "@/lib/theme";

const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Trigger icon per choice. */
const ICONS: Record<ThemeChoice, LucideIcon> = {
  system: Monitor,
  dark: Moon,
  light: Sun,
  neon: Zap,
  violet: Sparkles,
};

/** Each mode's background and accent, shown as a small split swatch in the menu. */
const SWATCH: Record<ThemeChoice, [string, string]> = {
  system: ["#ffffff", "#09090b"],
  dark: ["#000000", "#f4f4f5"],
  light: ["#ffffff", "#0b1736"],
  neon: ["#030716", "#22d3ee"],
  violet: ["#090514", "#a78bfa"],
};

function Swatch({ choice }: { choice: ThemeChoice }) {
  const [bg, accent] = SWATCH[choice];
  return (
    <span
      aria-hidden
      className="block h-4 w-4 rounded-full ring-1 ring-white/40"
      style={{ background: `linear-gradient(135deg, ${bg} 0 50%, ${accent} 50% 100%)` }}
    />
  );
}

/** Colour mode picker. The boot script in <head> already applied the saved mode before paint. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>(DEFAULT_THEME);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {}
    if (isThemeChoice(saved)) setChoice(saved);
    // Enable the colour transition only after first paint, so loading never animates.
    const t = requestAnimationFrame(() => document.documentElement.classList.add("theme-ready"));
    return () => cancelAnimationFrame(t);
  }, []);

  // "System" tracks the device setting live.
  useEffect(() => {
    if (choice !== "system") return;
    const mq = matchMedia(LIGHT_QUERY);
    const onChange = () => applyMode(resolveMode("system", mq.matches));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [choice]);

  function select(value: ThemeChoice) {
    setChoice(value);
    applyMode(resolveMode(value, matchMedia(LIGHT_QUERY).matches));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch {}
  }

  const Icon = ICONS[choice];
  const current = THEME_CHOICES.find((c) => c.value === choice)?.label ?? "";

  return (
    <Menu
      aria-label={`Colour theme: ${current}`}
      align="end"
      className={className}
      icon={<Icon strokeWidth={1.75} />}
      items={THEME_CHOICES.map((c) => ({
        icon: <Swatch choice={c.value} />,
        label: (
          <span className="flex min-w-32 items-center justify-between gap-4">
            {c.label}
            {c.value === choice && <Check className="h-4 w-4" strokeWidth={2} aria-label="selected" />}
          </span>
        ),
        onSelect: () => select(c.value),
      }))}
    />
  );
}
