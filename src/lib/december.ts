/**
 * Turns the questions read from the December 2026 PDFs (data/december-parsed.json, written by
 * scripts/extract-december-pdfs.py) into question-bank rows. Pure functions; no database here.
 */
import crypto from "node:crypto";
import { CHOICE_PLACEHOLDERS, imageLine, normalizeSprKey } from "./math-images";
import type { Difficulty } from "./mock-builder";

export interface ParsedDecember {
  key: string; // RW-001, MATH-036
  section: "RW" | "MATH";
  number: number;
  label: string; // heading printed in the book
  qtype: "MCQ" | "SPR";
  correct: string | null;
  mode: "text" | "image";
  reasons: string[];
  stem?: string;
  choices?: Record<string, string>;
  image?: string;
}

export interface DecemberRow {
  key: string;
  section: "RW" | "MATH";
  domain: string;
  skill: string;
  questionType: "MCQ" | "SPR";
  passageText: string | null;
  promptText: string;
  optionsJson: string | null;
  correctAnswer: string;
  explanation: string;
  weight: number; // length-based score used to estimate difficulty
}

export const DEFAULT_RW_PROMPT = "Which choice completes the text with the most logical and precise word or phrase?";

const RW_DOMAIN: Record<string, string> = {
  "Words in Context": "Craft and Structure",
  "Text Structure and Purpose": "Craft and Structure",
  "Cross-Text Connections": "Craft and Structure",
  "Central Ideas and Details": "Information and Ideas",
  "Command of Evidence": "Information and Ideas",
  Inferences: "Information and Ideas",
  Transitions: "Expression of Ideas",
  "Rhetorical Synthesis": "Expression of Ideas",
  Boundaries: "Standard English Conventions",
  "Form, Structure, and Sense": "Standard English Conventions",
};

const MATH_DOMAIN: Record<string, string> = {
  Algebra: "Algebra",
  "Advanced Math": "Advanced Math",
  "Problem Solving": "Problem-Solving and Data Analysis",
  Geometry: "Geometry and Trigonometry",
};

const TRANSITIONS = /^(however|moreover|furthermore|therefore|thus|consequently|similarly|likewise|nevertheless|nonetheless|instead|meanwhile|for example|for instance|in addition|in contrast|in particular|in fact|as a result|of course|on the contrary|on the other hand|by contrast|specifically|finally|first|next|then|indeed|still|also|additionally|accordingly|besides|hence|otherwise)\b/i;

export function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Splits an English stem into the passage and the question sentence the PDF merges together. */
export function splitPassagePrompt(stem: string): { passage: string | null; prompt: string } {
  const sentences = stem.split(/(?<=[.?!:])\s+(?=[A-Z“"‘'])/);
  const isQuestion = (s: string) => /^(Which|What|Based on|According to|The student|How|Why|Given|Complete)\b/.test(s) && /[?:]$/.test(s.trim());
  const last = sentences.length - 1;
  const at = [0, last].find((i) => isQuestion(sentences[i]) && sentences.length > 1);
  if (at !== undefined) {
    const prompt = sentences[at];
    const rest = sentences.filter((_, i) => i !== at).join(" ");
    return { passage: rest || null, prompt };
  }
  if (sentences.length === 1 && isQuestion(stem)) return { passage: null, prompt: stem };
  return { passage: stem, prompt: DEFAULT_RW_PROMPT };
}

export function rwSkill(stem: string, choices: Record<string, string>): string {
  const lower = stem.toLowerCase();
  const options = Object.values(choices);
  if (/conventions of standard english/.test(lower)) {
    const punctuation = options.some((o) => /[;:,—–]/.test(o)) && options.every((o) => o.split(/\s+/).length <= 14);
    return punctuation && options.some((o) => /[;:]/.test(o)) ? "Boundaries" : "Form, Structure, and Sense";
  }
  if (/transition/.test(lower) || (options.length === 4 && options.every((o) => TRANSITIONS.test(o.trim()) && o.split(/\s+/).length <= 4))) {
    return "Transitions";
  }
  if (/\bnotes?\b|the student wants to|while researching/.test(lower)) return "Rhetorical Synthesis";
  if (/text 1|text 2/.test(lower)) return "Cross-Text Connections";
  if (/quotation|data from the (graph|table)|complete the assertion|which finding|support the|weaken|strengthen|hypothesis|claim\?|illustrates the claim|best supports/.test(lower)) {
    return "Command of Evidence";
  }
  if (/most logically completes the text|most likely agree|suggests that|can be inferred|infer/.test(lower)) return "Inferences";
  if (/function|purpose of|overall structure|primarily serves/.test(lower)) return "Text Structure and Purpose";
  if (/main idea|central|according to the text|mainly about|best states the main/.test(lower)) return "Central Ideas and Details";
  if (/___/.test(stem) && words(stem) < 60 && !/\?/.test(stem)) return "Words in Context";
  if (/most logical and precise|most nearly mean|as used in the text/.test(lower)) return "Words in Context";
  return "Central Ideas and Details";
}

export function mathSkill(label: string, stem: string): string {
  const lower = stem.toLowerCase();
  switch (MATH_DOMAIN[label]) {
    case "Algebra":
      if (/system|simultaneous/.test(lower)) return "Systems of two linear equations";
      if (/inequalit|[<>≤≥]/.test(lower)) return "Linear inequalities";
      if (/\bf\(|\bg\(|function|slope|intercept/.test(lower)) return "Linear functions";
      if (/\bx\b.*\by\b|two variables/.test(lower)) return "Linear equations in two variables";
      return "Linear equations in one variable";
    case "Advanced Math":
      if (/equivalent|factor|expression/.test(lower)) return "Equivalent expressions";
      if (/exponential|quadratic|parabola|vertex|minimum|maximum|function|f\(x\)|g\(x\)|polynomial/.test(lower)) return "Nonlinear functions";
      return "Nonlinear equations in one variable and systems";
    case "Problem-Solving and Data Analysis":
      if (/percent|%/.test(lower)) return "Percentages";
      if (/probability|at random|chosen/.test(lower)) return "Probability and conditional probability";
      if (/scatterplot|line of best fit|model/.test(lower)) return "Two-variable data: Models and scatterplots";
      if (/margin of error|sample|survey|population/.test(lower)) return "Inference from sample statistics";
      if (/mean|median|mode|standard deviation|data set|histogram|range/.test(lower)) return "One-variable data: Distributions and measures";
      return "Ratios, rates, proportional relationships, and units";
    default:
      if (/circle|radius|arc|sector/.test(lower)) return "Circles";
      if (/sin|cos|tan|right triangle|hypotenuse|trigonometr/.test(lower)) return "Right triangles and trigonometry";
      if (/area|volume|perimeter|cylinder|cone|sphere|prism|cube/.test(lower)) return "Area and volume";
      return "Lines, angles, and triangles";
  }
}

export function sprKey(raw: string | null): string | null {
  return raw ? normalizeSprKey(raw.trim().replace(/^\[(.*)\]$/, "$1")) : null;
}

/** One bank row for one parsed question, or the reason it cannot be built. */
export function toRow(q: ParsedDecember): DecemberRow | { key: string; error: string } {
  if (!q.correct) return { key: q.key, error: "no correct answer" };
  let correct = q.correct;
  if (q.qtype === "SPR") {
    const key = sprKey(q.correct);
    if (!key) return { key: q.key, error: `typed answer not a number: ${q.correct}` };
    correct = key;
  }
  const explanation = `Correct answer: ${q.qtype === "SPR" ? correct.split("|")[0] : correct}.`;
  const base = { key: q.key, section: q.section, questionType: q.qtype, correctAnswer: correct, explanation } as const;

  if (q.mode === "image") {
    const skill = q.section === "RW" ? "Command of Evidence" : mathSkill(q.label, q.stem ?? "");
    const domain = q.section === "RW" ? RW_DOMAIN[skill] : MATH_DOMAIN[q.label];
    return {
      ...base,
      domain,
      skill,
      passageText: null,
      promptText: imageLine("Question", q.image!),
      optionsJson: q.qtype === "MCQ" ? CHOICE_PLACEHOLDERS : null,
      weight: 200,
    };
  }

  const stem = q.stem ?? "";
  const choices = q.choices ?? {};
  const optionsJson = q.qtype === "MCQ" ? JSON.stringify(["A", "B", "C", "D"].map((label) => ({ label, text: choices[label] ?? "" }))) : null;
  if (q.section === "RW") {
    const skill = rwSkill(stem, choices);
    const { passage, prompt } = splitPassagePrompt(stem);
    return { ...base, domain: RW_DOMAIN[skill], skill, passageText: passage, promptText: prompt, optionsJson, weight: words(stem) };
  }
  const skill = mathSkill(q.label, stem);
  const weight = words(stem) + (stem.includes("^{") ? 10 : 0) + (q.qtype === "SPR" ? 10 : 0);
  return { ...base, domain: MATH_DOMAIN[q.label], skill, passageText: null, promptText: stem, optionsJson, weight };
}

/** Relative difficulty: tertiles of the length score inside each section (the PDFs carry no difficulty). */
export function assignDifficulty(rows: DecemberRow[]): Map<string, Difficulty> {
  const out = new Map<string, Difficulty>();
  for (const section of ["RW", "MATH"] as const) {
    const sorted = rows.filter((r) => r.section === section).sort((a, b) => a.weight - b.weight || (a.key < b.key ? -1 : 1));
    sorted.forEach((r, i) => {
      const third = Math.floor((i * 3) / sorted.length);
      out.set(r.key, (["EASY", "MEDIUM", "HARD"] as const)[third]);
    });
  }
  return out;
}

export function contentHash(kind: "BANK" | "MOCK", row: Pick<DecemberRow, "key" | "correctAnswer" | "promptText">): string {
  return crypto.createHash("sha256").update(`DEC:${kind}:${row.key}:${row.correctAnswer}:${row.promptText.slice(0, 40)}`).digest("hex");
}
