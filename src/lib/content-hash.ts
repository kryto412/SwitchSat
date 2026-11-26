import crypto from "node:crypto";

function normalizeSegment(val: string | null | undefined): string {
  return (val ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function computeQuestionContentHash(input: {
  section: string;
  passageText?: string | null;
  promptText: string;
  correctAnswer: string;
}): string {
  const canonical = [
    normalizeSegment(input.section),
    normalizeSegment(input.passageText),
    normalizeSegment(input.promptText),
    normalizeSegment(input.correctAnswer),
  ].join("||");

  return crypto.createHash("sha256").update(canonical).digest("hex");
}
