import { CUSTOM_LEVELS, type CustomLevel } from "@/lib/custom-mock";
import { decideScoreKind } from "@/lib/score-kind";

export const REALISTIC_CATEGORY = "SWITCHPREP_REALISTIC";

export const CUSTOM_LEVEL_LABELS: Record<CustomLevel, string> = {
  EASY: "Easy",
  STANDARD: "Standard",
  DIFFICULT: "Difficult",
  CHALLENGE: "Challenge",
};

/** Human label for a stored custom level; never leaks the raw enum. */
export function customLevelLabel(level: string | null | undefined): string | null {
  if (!level) return null;
  return (CUSTOM_LEVELS as readonly string[]).includes(level)
    ? CUSTOM_LEVEL_LABELS[level as CustomLevel]
    : null;
}

interface MockLike {
  id: string;
  category?: string | null;
  completedByMe?: boolean;
}

/** SwitchPrep Realistic mocks first (list order preserved within each group). */
export function sortMocksRealisticFirst<T extends MockLike>(exams: T[]): T[] {
  const realistic = exams.filter((e) => e.category === REALISTIC_CATEGORY);
  const rest = exams.filter((e) => e.category !== REALISTIC_CATEGORY);
  return [...realistic, ...rest];
}

/**
 * Default test: the first untaken realistic mock (list is ordered by orderIndex);
 * if all are taken, the first realistic mock; with none, the first exam.
 */
export function pickDefaultMockId<T extends MockLike>(exams: T[]): string {
  const realistic = exams.filter((e) => e.category === REALISTIC_CATEGORY);
  const pick = realistic.find((e) => !e.completedByMe) ?? realistic[0] ?? exams[0];
  return pick?.id ?? "";
}

/**
 * Whether a full-mock attempt started with these settings will count toward
 * the student's score estimate. Mirrors decideScoreKind and explains why not.
 */
export function estimateEligibility(input: {
  examCategory: string | null | undefined;
  completedByMe: boolean;
  mockMode: "ADAPTIVE" | "FIXED" | "CUSTOM";
  examMode: "STRICT" | "FLEXIBLE";
}): { counts: boolean; reason: string | null } {
  const kind = decideScoreKind({
    attemptType: input.mockMode === "CUSTOM" ? "CUSTOM_MOCK" : "FULL_MOCK",
    module2Mode: input.mockMode === "FIXED" ? "FIXED_HARD" : "ADAPTIVE",
    examMode: input.examMode,
    examCategory: input.examCategory ?? null,
    hasEarlierCompletedOnSameExam: input.completedByMe,
  });
  if (kind === "ESTIMATE") return { counts: true, reason: null };
  if (input.mockMode === "CUSTOM") return { counts: false, reason: "custom difficulty" };
  if (input.mockMode === "FIXED") return { counts: false, reason: "Fixed Module 2" };
  if (input.examMode === "FLEXIBLE") return { counts: false, reason: "Flexible mode" };
  if (input.examCategory !== REALISTIC_CATEGORY && input.examCategory !== "NOVEMBER_2026") {
    return { counts: false, reason: "this test isn't a realistic mock" };
  }
  return { counts: false, reason: "you've already completed this mock" };
}

export type ScoreBadge ={ text: string; estimate: boolean };

export function scoreBadgeText(scoreKind: string | null | undefined): ScoreBadge {
  return scoreKind === "ESTIMATE"
    ? { text: "Score estimate", estimate: true }
    : { text: "Practice score — not an estimate", estimate: false };
}
