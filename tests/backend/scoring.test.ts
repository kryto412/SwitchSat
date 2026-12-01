import { describe, expect, it } from "vitest";
import {
  calculateSectionScaledScore,
  calculateTotalScore,
  determineModule2Tier,
  gradeSprAnswer,
} from "@/lib/scoring";

describe("SPR equivalence grading", () => {
  it("accepts integers, negatives, fractions, and equivalent decimals", () => {
    expect(gradeSprAnswer("42", "42")).toBe(true);
    expect(gradeSprAnswer("-4", "-4")).toBe(true);
    expect(gradeSprAnswer("1/2", "1/2")).toBe(true);
    expect(gradeSprAnswer("2/4", "1/2")).toBe(true);
    expect(gradeSprAnswer("0.5", "1/2")).toBe(true);
    expect(gradeSprAnswer(".5", "1/2")).toBe(true);
  });

  it("handles repeating decimals strictly requiring full character boxes", () => {
    expect(gradeSprAnswer("0.666", "2/3")).toBe(true);
    expect(gradeSprAnswer("0.667", "2/3")).toBe(true);
    expect(gradeSprAnswer(".6666", "2/3")).toBe(true);
    expect(gradeSprAnswer(".6667", "2/3")).toBe(true);
    expect(gradeSprAnswer("-0.667", "-2/3")).toBe(true);

    // Truncated shorts must be rejected
    expect(gradeSprAnswer("0.66", "2/3")).toBe(false);
    expect(gradeSprAnswer(".67", "2/3")).toBe(false);
    expect(gradeSprAnswer(".667", "2/3")).toBe(false);
  });

  it("rejects invalid formats like commas, mixed numbers, and symbols", () => {
    expect(gradeSprAnswer("1,000", "1000")).toBe(false);
    expect(gradeSprAnswer("3 1/2", "7/2")).toBe(false);
    expect(gradeSprAnswer("$50", "50")).toBe(false);
    expect(gradeSprAnswer("50%", "50")).toBe(false);
    expect(gradeSprAnswer("", "5")).toBe(false);
  });
});

describe("Adaptive routing boundaries", () => {
  it("routes >= 65% to HARD and < 65% to EASY on 10-question modules", () => {
    expect(determineModule2Tier(7, 10)).toBe("HARD");
    expect(determineModule2Tier(6, 10)).toBe("EASY");
  });

  it("routes >= 65% to HARD and < 65% to EASY on 27-question RW and 22-question Math modules", () => {
    expect(determineModule2Tier(18, 27)).toBe("HARD"); // 66.7%
    expect(determineModule2Tier(17, 27)).toBe("EASY"); // 63.0%
    expect(determineModule2Tier(15, 22)).toBe("HARD"); // 68.2%
    expect(determineModule2Tier(14, 22)).toBe("EASY"); // 63.6%
    expect(determineModule2Tier(13, 20)).toBe("HARD"); // exactly 65.0%
  });
});

describe("Scaled scoring bounds", () => {
  const sampleQuestions = [
    { id: "q1", questionType: "MCQ", correctAnswer: "A", difficulty: "EASY" },
    { id: "q2", questionType: "MCQ", correctAnswer: "B", difficulty: "MEDIUM" },
    { id: "q3", questionType: "SPR", correctAnswer: "5", difficulty: "HARD" },
  ];

  it("keeps HARD route within 450-800 in multiples of 10", () => {
    const minHard = calculateSectionScaledScore(sampleQuestions, [], "HARD", "RW");
    const maxHard = calculateSectionScaledScore(
      sampleQuestions,
      [
        { questionId: "q1", selectedAnswer: "A" },
        { questionId: "q2", selectedAnswer: "B" },
        { questionId: "q3", selectedAnswer: "5" },
      ],
      "HARD",
      "RW"
    );
    expect(minHard).toBe(450);
    expect(maxHard).toBe(800);
    expect(minHard % 10).toBe(0);
    expect(maxHard % 10).toBe(0);
  });

  it("keeps EASY route within 200-610 in multiples of 10", () => {
    const minEasy = calculateSectionScaledScore(sampleQuestions, [], "EASY", "RW");
    const maxEasy = calculateSectionScaledScore(
      sampleQuestions,
      [
        { questionId: "q1", selectedAnswer: "A" },
        { questionId: "q2", selectedAnswer: "B" },
        { questionId: "q3", selectedAnswer: "5" },
      ],
      "EASY",
      "RW"
    );
    expect(minEasy).toBe(200);
    expect(maxEasy).toBe(610);
    expect(minEasy % 10).toBe(0);
    expect(maxEasy % 10).toBe(0);
  });

  it("clamps total score between 400 and 1600", () => {
    expect(calculateTotalScore(200, 200)).toBe(400);
    expect(calculateTotalScore(800, 800)).toBe(1600);
    expect(calculateTotalScore(740, 720)).toBe(1460);
  });
});
