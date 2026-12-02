/** Colour modes the site supports. */
export const THEME_CHOICES = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "neon", label: "Neon blue" },
  { value: "violet", label: "Violet" },
] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number]["value"];

export const THEME_STORAGE_KEY = "sp-theme";
export const DEFAULT_THEME: ThemeChoice = "light";

/** Anything else saved (including the retired "system" choice) falls back to the default. */
export function isThemeChoice(v: unknown): v is ThemeChoice {
  return THEME_CHOICES.some((c) => c.value === v);
}

/** data-mode drives the site's colours; data-theme tells glisse whether it's light or dark. */
export function applyMode(mode: ThemeChoice, root: HTMLElement = document.documentElement) {
  root.dataset.mode = mode;
  root.dataset.theme = mode === "light" ? "light" : "dark";
}

/**
 * Runs in <head> before paint so the saved mode shows on first frame (no flash).
 * Kept dependency-free and in sync with isThemeChoice/applyMode above.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{
var c=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
var ok=${JSON.stringify(THEME_CHOICES.map((c) => c.value))};if(ok.indexOf(c)<0)c=${JSON.stringify(DEFAULT_THEME)};
var r=document.documentElement;r.dataset.mode=c;r.dataset.theme=c==="light"?"light":"dark";
}catch(e){}})();`;
