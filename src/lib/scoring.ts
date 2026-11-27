import { ADAPTIVE_ROUTING_THRESHOLD } from "./constants";

export interface GradableQuestion {
  id: string;
  questionType: string;
  correctAnswer: string;
  difficulty: string;
}

export interface AnswerForScoring {
  questionId: string;
  selectedAnswer: string | null;
}

export const DIFFICULTY_WEIGHTS: Record<string, number> = {
  EASY: 1.0,
  MEDIUM: 1.25,
  HARD: 1.5,
};

export type Module2RoutingMode = "ADAPTIVE" | "FIXED_HARD" | "FIXED_EASY";

export interface Module1EvaluationResult {
  rawCorrect: number;
  totalQuestions: number;
  weightedPct: number;
  routedTier: "EASY" | "HARD";
}

/**
 * Calculates difficulty-weighted accuracy and determines Module 2 routing tier.
 * Weights: EASY = 1.0, MEDIUM = 1.25, HARD = 1.5
 * Thresholds for ADAPTIVE:
 *  - RW: weightedPct >= 0.63 (~17-18+/27) -> HARD, else EASY
 *  - MATH: weightedPct >= 0.65 (~14-15+/22) -> HARD, else EASY
 * FIXED_HARD always routes to HARD.
 * FIXED_EASY always routes to EASY.
 */
export function evaluateModule1Performance(
  questions: GradableQuestion[],
  answers: AnswerForScoring[],
  section: "RW" | "MATH",
  mode: Module2RoutingMode = "ADAPTIVE"
): Module1EvaluationResult {
  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedAnswer]));
  let rawCorrect = 0;
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const q of questions) {
    const weight = DIFFICULTY_WEIGHTS[q.difficulty] ?? 1.0;
    totalWeight += weight;
    const selected = answerMap.get(q.id);
    if (gradeQuestionAnswer(q.questionType, selected, q.correctAnswer)) {
      rawCorrect++;
      earnedWeight += weight;
    }
  }

  const weightedPct = totalWeight > 0 ? earnedWeight / totalWeight : 0;

  let routedTier: "EASY" | "HARD";
  if (mode === "FIXED_HARD") {
    routedTier = "HARD";
  } else if (mode === "FIXED_EASY") {
    routedTier = "EASY";
  } else {
    // ADAPTIVE
    const threshold = section === "RW" ? 0.63 : 0.65;
    routedTier = weightedPct >= threshold ? "HARD" : "EASY";
  }

  return {
    rawCorrect,
    totalQuestions: questions.length,
    weightedPct: Math.round(weightedPct * 1000) / 1000,
    routedTier,
  };
}

/**
 * Parses a numeric or fraction string (e.g. "-3/4", ".5", "0.6667", "42") into a number.
 * Returns null if the string is not a valid DSAT SPR numeric representation.
 */
export function parseNumericOrFraction(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;

  if (cleaned.includes("/")) {
    const parts = cleaned.split("/");
    if (parts.length !== 2) return null;
    const [numStr, denStr] = parts;
    if (!numStr || !denStr) return null;
    const num = Number(numStr);
    const den = Number(denStr);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
      return null;
    }
    return num / den;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Evaluates whether a student's SPR (Student-Produced Response) input matches
 * any pipe-delimited accepted answer or is mathematically equivalent.
 */
export function gradeSprAnswer(
  studentInput: string | null | undefined,
  acceptedSpec: string
): boolean {
  if (!studentInput) return false;
  const trimmedInput = studentInput.trim();
  if (!trimmedInput) return false;

  const acceptedVariants = acceptedSpec
    .split("|")
    .map((v) => v.trim())
    .filter(Boolean);

  // Direct case-insensitive string match
  for (const variant of acceptedVariants) {
    if (trimmedInput.toLowerCase() === variant.toLowerCase()) {
      return true;
    }
  }

  // Numeric & fractional equivalence
  const studentVal = parseNumericOrFraction(trimmedInput);
  if (studentVal === null) return false;

  const decimalMatch = trimmedInput.match(/\.(\d+)$/);
  const decimalPlaces = decimalMatch ? decimalMatch[1].length : 0;
  const maxAllowedChars = trimmedInput.startsWith("-") ? 6 : 5;

  for (const variant of acceptedVariants) {
    const variantVal = parseNumericOrFraction(variant);
    if (variantVal === null) continue;

    const diff = Math.abs(studentVal - variantVal);
    if (diff <= 1e-4) {
      return true;
    }

    // For repeating/non-terminating fractions (e.g., 2/3), require filling all
    // available character boxes (5 positive / 6 negative): e.g. 0.666, 0.667, .6666, .6667 pass;
    // truncated shorts like 0.66 or .67 fail.
    if (
      variant.includes("/") &&
      decimalPlaces >= 3 &&
      trimmedInput.length >= maxAllowedChars &&
      diff <= 0.001
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Grades either an MCQ or SPR question.
 */
export function gradeQuestionAnswer(
  questionType: string,
  selectedAnswer: string | null | undefined,
  correctAnswer: string
): boolean {
  if (!selectedAnswer || !selectedAnswer.trim()) return false;

  if (questionType === "SPR") {
    return gradeSprAnswer(selectedAnswer, correctAnswer);
  }

  return selectedAnswer.trim().toUpperCase() === correctAnswer.trim().toUpperCase();
}

/**
 * Determines Module 2 adaptive tier based on Module 1 accuracy.
 * Routes to HARD if accuracy >= 65% (e.g. >= 18/27 for RW, >= 15/22 for Math).
 */
export function determineModule2Tier(
  correctCount: number,
  totalQuestions: number
): "EASY" | "HARD" {
  if (totalQuestions <= 0) return "EASY";
  const accuracy = correctCount / totalQuestions;
  return accuracy >= ADAPTIVE_ROUTING_THRESHOLD ? "HARD" : "EASY";
}

function roundToNearest10(val: number): number {
  return Math.round(val / 10) * 10;
}

/**
 * Calculates scaled DSAT section score (200 - 800, increments of 10)
 * using difficulty-weighted accuracy and adaptive routing ceilings:
 *  - HARD Module 2 route: 460 - 800
 *  - EASY Module 2 route: 200 - 620
 */
export function calculateSectionScaledScore(
  questions: GradableQuestion[],
  answers: AnswerForScoring[],
  module2Tier: "EASY" | "HARD"
): number {
  if (questions.length === 0) {
    return module2Tier === "HARD" ? 460 : 200;
  }

  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedAnswer]));

  let totalWeight = 0;
  let earnedWeight = 0;

  for (const q of questions) {
    const weight = DIFFICULTY_WEIGHTS[q.difficulty] ?? 1.0;
    totalWeight += weight;
    const selected = answerMap.get(q.id);
    if (gradeQuestionAnswer(q.questionType, selected, q.correctAnswer)) {
      earnedWeight += weight;
    }
  }

  const ratio = totalWeight > 0 ? earnedWeight / totalWeight : 0;

  if (module2Tier === "HARD") {
    const raw = 460 + ratio * (800 - 460);
    return Math.min(800, Math.max(460, roundToNearest10(raw)));
  } else {
    const raw = 200 + ratio * (620 - 200);
    return Math.min(620, Math.max(200, roundToNearest10(raw)));
  }
}

export function calculateTotalScore(rwScore: number, mathScore: number): number {
  return Math.min(1600, Math.max(400, rwScore + mathScore));
}
