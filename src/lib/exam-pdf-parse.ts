/**
 * Splits a November 2026 exam PDF into questions using the PDF's own layout.
 * Answer labels are separate small items (8.5pt "A".."D"), so a passage that
 * starts "A student…" or mentions "Text B" can never be mistaken for a choice.
 */
export interface PdfItem {
  str: string;
  x: number;
  y: number;
  size: number;
  page: number;
}

export interface ParsedQuestion {
  number: number;
  isMcq: boolean;
  passage: string | null;
  prompt: string;
  options: { label: string; text: string }[] | null;
}

const LABEL_SIZE = 8.5;
const HEADER = /^(CHOOSE THE BEST ANSWER|ENTER YOUR ANSWER)/;
// Page furniture that can fall between two questions.
const CHROME = /^(\d+ questions · \d+ minutes( · Calculator allowed)?|(Reading and Writing|Math) — Module \d)$/;
const LABELS = ["A", "B", "C", "D"];
// A vertical gap this large (in points) starts a new paragraph; lines sit ~16 apart.
const PARAGRAPH_GAP = 24;

const isLabel = (it: PdfItem, label: string) =>
  it.str.trim() === label && Math.abs(it.size - LABEL_SIZE) < 0.2;

function joinItems(items: PdfItem[]): string {
  let out = "";
  let prev: PdfItem | null = null;
  for (const it of items) {
    if (prev && (prev.page !== it.page || Math.abs(prev.y - it.y) > 3)) out += " ";
    out += it.str;
    prev = it;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** The question itself is the stem's last paragraph; anything above it is the passage. */
function splitStem(items: PdfItem[]): { passage: string | null; prompt: string } {
  const lines = items.filter((i) => i.str.trim());
  for (let i = lines.length - 1; i > 0; i--) {
    const above = lines[i - 1];
    const below = lines[i];
    if (above.page === below.page && above.y - below.y > PARAGRAPH_GAP) {
      const at = items.indexOf(below);
      return { passage: joinItems(items.slice(0, at)) || null, prompt: joinItems(items.slice(at)) };
    }
  }
  return { passage: null, prompt: joinItems(items) };
}

function parseOne(number: number, isMcq: boolean, body: PdfItem[]): ParsedQuestion {
  const at: number[] = [];
  if (isMcq) {
    let from = 0;
    for (const label of LABELS) {
      const i = body.findIndex((it, idx) => idx >= from && isLabel(it, label));
      if (i === -1) break;
      at.push(i);
      from = i + 1;
    }
  }
  const complete = at.length === 4;
  const stem = splitStem(complete ? body.slice(0, at[0]) : body);
  return {
    number,
    isMcq,
    ...stem,
    options: complete
      ? LABELS.map((label, k) => ({ label, text: joinItems(body.slice(at[k] + 1, at[k + 1])) }))
      : null,
  };
}

/** `items` must be in the PDF's content order. */
export function parseExamItems(source: PdfItem[]): ParsedQuestion[] {
  const items = source.filter((it) => !CHROME.test(it.str.trim()));
  const heads: { start: number; bodyStart: number; number: number; isMcq: boolean }[] = [];
  items.forEach((it, i) => {
    if (!HEADER.test(it.str.trim())) return;
    let j = i - 1;
    while (j >= 0 && !items[j].str.trim()) j--;
    if (j < 0 || !/^\d{1,2}$/.test(items[j].str.trim())) return;
    heads.push({
      start: j,
      bodyStart: i + 1,
      number: Number(items[j].str.trim()),
      isMcq: it.str.includes("CHOOSE"),
    });
  });
  return heads.map((h, k) =>
    parseOne(h.number, h.isMcq, items.slice(h.bodyStart, heads[k + 1]?.start ?? items.length))
  );
}
