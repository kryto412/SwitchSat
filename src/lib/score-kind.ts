export type ScoreKind = "ESTIMATE" | "PRACTICE";

const ESTIMATE_CATEGORIES = ["SWITCHPREP_REALISTIC", "NOVEMBER_2026"];

export function decideScoreKind(input: {
  attemptType: string;
  module2Mode: string;
  examMode: string;
  examCategory: string | null;
  hasEarlierCompletedOnSameExam: boolean;
}): ScoreKind {
  const isEstimate =
    input.attemptType === "FULL_MOCK" &&
    input.module2Mode === "ADAPTIVE" &&
    input.examMode === "STRICT" &&
    input.examCategory !== null &&
    ESTIMATE_CATEGORIES.includes(input.examCategory) &&
    !input.hasEarlierCompletedOnSameExam;
  return isEstimate ? "ESTIMATE" : "PRACTICE";
}
