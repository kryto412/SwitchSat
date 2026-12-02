/** Colour modes the site supports. "system" follows the device's light/dark setting. */
export const THEME_CHOICES = [
  { value: "system", label: "System" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "neon", label: "Neon blue" },
  { value: "violet", label: "Violet" },
] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number]["value"];
export type ThemeMode = Exclude<ThemeChoice, "system">;

export const THEME_STORAGE_KEY = "sp-theme";
export const DEFAULT_THEME: ThemeChoice = "dark";

export function isThemeChoice(v: unknown): v is ThemeChoice {
  return THEME_CHOICES.some((c) => c.value === v);
}

export function resolveMode(choice: ThemeChoice, prefersLight: boolean): ThemeMode {
  if (choice === "system") return prefersLight ? "light" : "dark";
  return choice;
}

/** data-mode drives the site's colours; data-theme tells glisse whether it's light or dark. */
export function applyMode(mode: ThemeMode, root: HTMLElement = document.documentElement) {
  root.dataset.mode = mode;
  root.dataset.theme = mode === "light" ? "light" : "dark";
}

/**
 * Runs in <head> before paint so the saved mode shows on first frame (no flash).
 * Kept dependency-free and in sync with resolveMode/applyMode above.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{
var c=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||${JSON.stringify(DEFAULT_THEME)};
var ok=${JSON.stringify(THEME_CHOICES.map((c) => c.value))};if(ok.indexOf(c)<0)c=${JSON.stringify(DEFAULT_THEME)};
var m=c==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):c;
var r=document.documentElement;r.dataset.mode=m;r.dataset.theme=m==="light"?"light":"dark";
}catch(e){}})();`;
