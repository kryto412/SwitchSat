/**
 * Math questions whose equations were lost in the PDF import are shown as
 * images cut from the PDF. A question's text is then a single image line that
 * MathMarkdown renders.
 */

/** A whole line of the form ![alt](/uploads/….png). Only our own uploads are allowed. */
export const IMAGE_LINE = /^!\[([^\]]*)\]\((\/uploads\/(?:[\w-]+\/)*[\w-]+\.png)\)$/;

export const imageLine = (alt: string, src: string) => `![${alt}](${src})`;

export const CHOICE_PLACEHOLDERS = JSON.stringify(
  ["A", "B", "C", "D"].map((label) => ({ label, text: `Choice ${label}` })),
);

const NUMBER = /^-?(\d+(\.\d*)?|\.\d+)(\/\d+)?$/;

/**
 * Turns an answer as the PDF writes it ("25/4, 6.25", "7, 8, and 13", "3,540")
 * into the pipe-separated list the grader reads. Returns null if any part is not
 * a number, so that it can be checked by hand.
 */
export function normalizeSprKey(raw: string): string | null {
  const parts = raw
    .replace(/−/g, "-")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .split(/\||,\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+/)
    .map((p) => p.trim().replace(/\.$/, ""))
    .filter(Boolean);
  if (!parts.length || !parts.every((p) => NUMBER.test(p))) return null;
  return [...new Set(parts)].join("|");
}
