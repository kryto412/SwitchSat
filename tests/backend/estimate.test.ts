import { describe, expect, it } from "vitest";
import {
  computeEstimate,
  estimateBefore,
  isGuestEmail,
  realScoreSchema,
  sectionScoreError,
  summarizeErrors,
} from "@/lib/estimate";

const day = (n: number) => new Date(Date.UTC(2026, 5, 1) + n * 86400000);

describe("computeEstimate", () => {
  it("returns null for no attempts", () => {
    expect(computeEstimate([])).toBeNull();
  });
  it("uses the latest 3 of 5 attempts", () => {
    const attempts = [1000, 1100, 1300, 1330, 1370].map((totalScore, i) => ({
      totalScore,
      completedAt: day(i),
    }));
    expect(computeEstimate(attempts)).toEqual({
      score: 1330,
      low: 1300,
      high: 1370,
      count: 3,
    });
  });
  it("sorts by completedAt regardless of input order", () => {
    const r = computeEstimate([
      { totalScore: 1400, completedAt: day(5) },
      { totalScore: 800, completedAt: day(1) },
    ]);
    expect(r?.count).toBe(2);
    expect(r?.score).toBe(1100);
  });
});

describe("estimateBefore", () => {
  const testDate = day(100);
  it("includes the window edges and excludes 61 days before / after", () => {
    const attempts = [
      { totalScore: 1000, completedAt: day(100 - 61) },
      { totalScore: 1200, completedAt: day(100 - 60) },
      { totalScore: 1400, completedAt: day(100) },
      { totalScore: 1600, completedAt: day(101) },
    ];
    expect(estimateBefore(testDate, attempts)).toEqual({
      score: 1300,
      low: 1200,
      high: 1400,
      count: 2,
    });
  });
  it("returns null when nothing is in the window", () => {
    expect(
      estimateBefore(testDate, [{ totalScore: 1000, completedAt: day(0) }])
    ).toBeNull();
  });
});

describe("realScoreSchema", () => {
  const valid = { testDate: "2026-01-10", rwScore: 650, mathScore: 700, totalScore: 1350 };
  it("accepts a valid score", () => {
    expect(realScoreSchema.safeParse(valid).success).toBe(true);
  });
  it("accepts today's date", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(realScoreSchema.safeParse({ ...valid, testDate: today }).success).toBe(true);
  });
  it("rejects total not equal to the sum", () => {
    const r = realScoreSchema.safeParse({ ...valid, totalScore: 1340 });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toBe("Total must equal Reading & Writing + Math.");
    }
  });
  it("rejects a section score of 655", () => {
    expect(
      realScoreSchema.safeParse({ ...valid, rwScore: 655, totalScore: 1355 }).success
    ).toBe(false);
  });
  it("rejects a section score of 810", () => {
    expect(
      realScoreSchema.safeParse({ ...valid, mathScore: 810, totalScore: 1460 }).success
    ).toBe(false);
  });
  it("rejects a future date", () => {
    const future = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    expect(realScoreSchema.safeParse({ ...valid, testDate: future }).success).toBe(false);
  });
});

describe("isGuestEmail", () => {
  it("detects guest emails", () => {
    expect(isGuestEmail("guest_abc@guest.switchprep.local")).toBe(true);
    expect(isGuestEmail("a@example.com")).toBe(false);
    expect(isGuestEmail(null)).toBe(false);
    expect(isGuestEmail(undefined)).toBe(false);
  });
});

describe("summarizeErrors", () => {
  it("summarizes errors overall and by real-score band", () => {
    const s = summarizeErrors([
      { real: 1200, estimate: 1250 },
      { real: 1400, estimate: 1380 },
      { real: 950, estimate: 1000 },
    ]);
    expect(s.count).toBe(3);
    expect(s.meanError).toBeCloseTo(26.67, 2);
    expect(s.meanAbsError).toBe(40);
    expect(s.byBand["<1000"]).toEqual({ count: 1, meanError: 50, meanAbsError: 50 });
    expect(s.byBand["1000-1290"]).toEqual({ count: 1, meanError: 50, meanAbsError: 50 });
    expect(s.byBand["1300+"]).toEqual({ count: 1, meanError: -20, meanAbsError: 20 });
  });

  it("reports null means for empty input and empty bands", () => {
    const empty = summarizeErrors([]);
    expect(empty.count).toBe(0);
    expect(empty.meanError).toBeNull();
    expect(empty.meanAbsError).toBeNull();
    expect(empty.byBand["1300+"]).toEqual({ count: 0, meanError: null, meanAbsError: null });
  });

  it("uses inclusive band boundaries on the real score", () => {
    const s = summarizeErrors([
      { real: 999, estimate: 999 },
      { real: 1000, estimate: 1000 },
      { real: 1290, estimate: 1290 },
      { real: 1300, estimate: 1300 },
    ]);
    expect(s.byBand["<1000"].count).toBe(1);
    expect(s.byBand["1000-1290"].count).toBe(2);
    expect(s.byBand["1300+"].count).toBe(1);
  });
});

describe("sectionScoreError", () => {
  it("accepts empty and valid section scores", () => {
    for (const v of ["", "200", "550", "800"]) expect(sectionScoreError(v)).toBeNull();
  });

  it("rejects scores outside 200-800, so the total can't pass 1600", () => {
    expect(sectionScoreError("900")).toMatch(/200–800/);
    expect(sectionScoreError("190")).toMatch(/200–800/);
  });

  it("rejects scores not ending in 0 and non-numbers", () => {
    expect(sectionScoreError("555")).toMatch(/end in 0/);
    expect(sectionScoreError("5a0")).toMatch(/Whole numbers/);
  });

  it("server schema rejects a 900 section even if the total adds up", () => {
    const r = realScoreSchema.safeParse({ testDate: "2026-01-10", rwScore: 800, mathScore: 900, totalScore: 1700 });
    expect(r.success).toBe(false);
  });
});
