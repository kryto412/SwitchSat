import { CUSTOM_LEVELS, type CustomLevel } from "@/lib/custom-mock";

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

export type ScoreBadge = { text: string; estimate: boolean };

export function scoreBadgeText(scoreKind: string | null | undefined): ScoreBadge {
  return scoreKind === "ESTIMATE"
    ? { text: "Score estimate", estimate: true }
    : { text: "Practice score — not an estimate", estimate: false };
}
