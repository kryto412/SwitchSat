import { describe, expect, it } from "vitest";
import { decideScoreKind } from "@/lib/score-kind";

const base = {
  attemptType: "FULL_MOCK",
  module2Mode: "ADAPTIVE",
  examMode: "STRICT",
  examCategory: "SWITCHPREP_REALISTIC" as string | null,
  hasEarlierCompletedOnSameExam: false,
};

describe("decideScoreKind", () => {
  it("returns ESTIMATE when every condition holds", () => {
    expect(decideScoreKind(base)).toBe("ESTIMATE");
    expect(decideScoreKind({ ...base, examCategory: "NOVEMBER_2026" })).toBe("ESTIMATE");
  });
  it.each([
    ["FIXED_HARD", { module2Mode: "FIXED_HARD" }],
    ["FLEXIBLE", { examMode: "FLEXIBLE" }],
    ["OFFICIAL_STYLE", { examCategory: "OFFICIAL_STYLE" }],
    ["BLUEBOOK", { examCategory: "BLUEBOOK" }],
    ["CUSTOM_MOCK", { attemptType: "CUSTOM_MOCK" }],
    ["earlier completed", { hasEarlierCompletedOnSameExam: true }],
    ["null category", { examCategory: null }],
  ])("returns PRACTICE for %s", (_n, patch) => {
    expect(decideScoreKind({ ...base, ...patch })).toBe("PRACTICE");
  });
});
