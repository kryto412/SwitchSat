import { describe, expect, it } from "vitest";
import {
  SCORE_CURVE_VERSION,
  SECTION_FULL_LENGTH,
  lookupScaledScore,
} from "@/lib/score-curves";

describe("score curves", () => {
  it("exposes version and section lengths", () => {
    expect(SCORE_CURVE_VERSION).toBe("2026-12-v1");
    expect(SECTION_FULL_LENGTH).toEqual({ RW: 54, MATH: 44 });
  });

  it("every table is non-decreasing and within 200-800 in steps of 10", () => {
    for (const section of ["RW", "MATH"] as const) {
      for (const route of ["EASY", "HARD"] as const) {
        const len = SECTION_FULL_LENGTH[section];
        let prev = 0;
        for (let raw = 0; raw <= len; raw++) {
          const s = lookupScaledScore(section, route, raw, len);
          expect(s).toBeGreaterThanOrEqual(200);
          expect(s).toBeLessThanOrEqual(800);
          expect(s % 10).toBe(0);
          expect(s).toBeGreaterThanOrEqual(prev);
          prev = s;
        }
      }
    }
  });

  it("hard route top is steep", () => {
    expect(lookupScaledScore("RW", "HARD", 54, 54)).toBe(800);
    expect(lookupScaledScore("RW", "HARD", 53, 54)).toBe(790);
    expect(lookupScaledScore("RW", "HARD", 52, 54)).toBe(780);
    expect(lookupScaledScore("MATH", "HARD", 44, 44)).toBe(800);
    expect(lookupScaledScore("MATH", "HARD", 43, 44)).toBe(790);
  });

  it("easy route is capped", () => {
    expect(lookupScaledScore("RW", "EASY", 54, 54)).toBe(610);
    expect(lookupScaledScore("MATH", "EASY", 44, 44)).toBe(610);
    expect(lookupScaledScore("RW", "EASY", 0, 54)).toBe(200);
    expect(lookupScaledScore("MATH", "EASY", 0, 44)).toBe(200);
  });

  it("partial attempts are rescaled", () => {
    expect(lookupScaledScore("RW", "HARD", 27, 27)).toBe(800);
    expect(lookupScaledScore("MATH", "EASY", 11, 22)).toBe(
      lookupScaledScore("MATH", "EASY", 22, 44)
    );
  });
});
