import { describe, expect, it } from "vitest";
import {
  computeEstimate,
  estimateBefore,
  isGuestEmail,
  realScoreSchema,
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
