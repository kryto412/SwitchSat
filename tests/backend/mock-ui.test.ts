import { describe, expect, it } from "vitest";
import {
  estimateEligibility,
  customLevelLabel,
  pickDefaultMockId,
  scoreBadgeText,
  sortMocksRealisticFirst,
} from "@/lib/mock-ui";

const R = "SWITCHPREP_REALISTIC";

describe("customLevelLabel", () => {
  it("maps enums to human labels", () => {
    expect(customLevelLabel("CHALLENGE")).toBe("Challenge");
    expect(customLevelLabel("EASY")).toBe("Easy");
    expect(customLevelLabel("STANDARD")).toBe("Standard");
    expect(customLevelLabel("DIFFICULT")).toBe("Difficult");
  });
  it("returns null for empty or unknown", () => {
    expect(customLevelLabel(null)).toBeNull();
    expect(customLevelLabel("NOPE")).toBeNull();
  });
});

describe("pickDefaultMockId", () => {
  it("picks the first untaken realistic mock", () => {
    const exams = [
      { id: "old", category: "NOVEMBER_2026", completedByMe: false },
      { id: "r1", category: R, completedByMe: true },
      { id: "r2", category: R, completedByMe: false },
      { id: "r3", category: R, completedByMe: false },
    ];
    expect(pickDefaultMockId(exams)).toBe("r2");
  });
  it("falls back to the first realistic when all are taken", () => {
    const exams = [
      { id: "r1", category: R, completedByMe: true },
      { id: "r2", category: R, completedByMe: true },
    ];
    expect(pickDefaultMockId(exams)).toBe("r1");
  });
  it("falls back to the first exam when no realistic exists, and empty string for none", () => {
    expect(pickDefaultMockId([{ id: "x", category: "BLUEBOOK" }])).toBe("x");
    expect(pickDefaultMockId([])).toBe("");
  });
});

describe("sortMocksRealisticFirst", () => {
  it("puts realistic first and keeps order otherwise", () => {
    const sorted = sortMocksRealisticFirst([
      { id: "a", category: "BLUEBOOK" },
      { id: "r1", category: R },
      { id: "b", category: "NOVEMBER_2026" },
      { id: "r2", category: R },
    ]);
    expect(sorted.map((e) => e.id)).toEqual(["r1", "r2", "a", "b"]);
  });
});

describe("scoreBadgeText", () => {
  it("labels estimate vs practice", () => {
    expect(scoreBadgeText("ESTIMATE").text).toBe("Score estimate");
    expect(scoreBadgeText("PRACTICE").text).toBe("Practice score — not an estimate");
    expect(scoreBadgeText(undefined).estimate).toBe(false);
  });
});

describe("estimateEligibility", () => {
  const base = {
    examCategory: R,
    completedByMe: false,
    mockMode: "ADAPTIVE" as const,
    examMode: "STRICT" as const,
  };
  it("counts for a fresh adaptive strict realistic mock", () => {
    expect(estimateEligibility(base)).toEqual({ counts: true, reason: null });
  });
  it("explains a retake", () => {
    expect(estimateEligibility({ ...base, completedByMe: true })).toEqual({
      counts: false,
      reason: "you've already completed this mock",
    });
  });
  it("explains flexible mode", () => {
    expect(estimateEligibility({ ...base, examMode: "FLEXIBLE" }).reason).toBe("Flexible mode");
  });
  it("explains fixed module 2", () => {
    expect(estimateEligibility({ ...base, mockMode: "FIXED" }).reason).toBe("Fixed Module 2");
  });
  it("explains non-realistic tests", () => {
    expect(estimateEligibility({ ...base, examCategory: "OFFICIAL_PRACTICE" })).toEqual({
      counts: false,
      reason: "this test isn't a realistic mock",
    });
    expect(estimateEligibility({ ...base, examCategory: null }).reason).toBe(
      "this test isn't a realistic mock"
    );
  });
  it("explains custom difficulty", () => {
    expect(estimateEligibility({ ...base, mockMode: "CUSTOM" }).reason).toBe("custom difficulty");
  });
});
