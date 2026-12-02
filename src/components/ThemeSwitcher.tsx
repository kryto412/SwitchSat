"use client";

import { useEffect, useState } from "react";
import { Select } from "glisse";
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

  function select(value: string) {
    if (!isThemeChoice(value)) return;
    setChoice(value);
    applyMode(resolveMode(value, matchMedia(LIGHT_QUERY).matches));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch {}
  }

  return (
    <Select
      aria-label="Colour theme"
      className={className}
      items={THEME_CHOICES.map((c) => ({ value: c.value, label: c.label }))}
      value={choice}
      onValueChange={select}
    />
  );
}
