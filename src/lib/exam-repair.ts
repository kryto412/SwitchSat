/**
 * Repairs questions that the November 2026 import split at the wrong "A"/"B"
 * (for example the "A" in "A student…"). It rebuilds the original text from the
 * stored fields and splits it again at the last A, B, C, D markers.
 */
export interface Split {
  stem: string;
  options: string[]; // A, B, C, D
}

// Page furniture the import glued onto the last choice of a module or page.
const TRAILING_CHROME =
  /\s*((Reading and Writing|Math) — Module \d\s*)?(\d+ questions · \d+ minutes( · Calculator allowed)?)?\s*$/;

export const stripChrome = (text: string) => text.replace(TRAILING_CHROME, "").trim();

export function rebuild(stem: string, options: string[]): string {
  const [a, b, c, d] = options;
  return `${stem} A ${a} B ${b} C ${c} D ${d}`.replace(/\s+/g, " ").trim();
}

export function splitAtLastMarkers(full: string): Split | null {
  let rest = full;
  const options: string[] = [];
  for (const label of ["D", "C", "B", "A"]) {
    const at = Math.max(rest.lastIndexOf(` ${label} `), rest.startsWith(`${label} `) ? 0 : -1);
    if (at === -1) return null;
    options.unshift(rest.slice(at).trim().slice(2).trim());
    rest = rest.slice(0, at);
  }
  options[3] = stripChrome(options[3]);
  return options.every(Boolean) ? { stem: rest.trim(), options } : null;
}

/** These questions hold plain money amounts; a bare "$" pair would be typeset as math. */
export const escapeDollars = (text: string) => text.replace(/(?<!\\)\$/g, "\\$");
