import { describe, expect, it } from "vitest";
import {
  evaluateModule1Performance,
  calculateSectionScaledScore,
  calculateTotalScore,
  type GradableQuestion,
  type AnswerForScoring,
} from "@/lib/scoring";

describe("Adaptive Routing Engine (Module 2 Routing & Scaled Scoring)", () => {
  const createMockQuestions = (
    count: number,
    difficulty: "EASY" | "MEDIUM" | "HARD"
  ): GradableQuestion[] => {
    return Array.from({ length: count }, (_, i) => ({
      id: `q-${difficulty}-${i + 1}`,
      questionType: "MCQ",
      correctAnswer: "A",
      difficulty,
    }));
  };

  it("routes strong Module 1 performance (>= 63% RW) automatically to HARD", () => {
    // 27 RW questions: 9 Easy (wt 1.0), 9 Medium (wt 1.25), 9 Hard (wt 1.5)
    // Total weight = 9*1.0 + 9*1.25 + 9*1.5 = 9 + 11.25 + 13.5 = 33.75
    const questions: GradableQuestion[] = [
      ...createMockQuestions(9, "EASY"),
      ...createMockQuestions(9, "MEDIUM"),
      ...createMockQuestions(9, "HARD"),
    ];

    // Answer 20 questions correctly (all 9 Easy, all 9 Medium, 2 Hard)
    // Earned weight = 9 + 11.25 + 2*1.5 = 23.25 -> 23.25 / 33.75 = 68.8%
    const answers: AnswerForScoring[] = [
      ...Array.from({ length: 9 }, (_, i) => ({ questionId: `q-EASY-${i + 1}`, selectedAnswer: "A" })),
      ...Array.from({ length: 9 }, (_, i) => ({ questionId: `q-MEDIUM-${i + 1}`, selectedAnswer: "A" })),
      ...Array.from({ length: 2 }, (_, i) => ({ questionId: `q-HARD-${i + 1}`, selectedAnswer: "A" })),
      ...Array.from({ length: 7 }, (_, i) => ({ questionId: `q-HARD-${i + 3}`, selectedAnswer: "B" })),
    ];

    const result = evaluateModule1Performance(questions, answers, "RW", "ADAPTIVE");
    expect(result.rawCorrect).toBe(20);
    expect(result.weightedPct).toBeGreaterThanOrEqual(0.63);
    expect(result.routedTier).toBe("HARD");
  });

  it("routes low Module 1 performance (< 63% RW) automatically to EASY", () => {
    const questions: GradableQuestion[] = [
      ...createMockQuestions(9, "EASY"),
      ...createMockQuestions(9, "MEDIUM"),
      ...createMockQuestions(9, "HARD"),
    ];

    // Answer only 10 questions correctly
    const answers: AnswerForScoring[] = [
      ...Array.from({ length: 8 }, (_, i) => ({ questionId: `q-EASY-${i + 1}`, selectedAnswer: "A" })),
      ...Array.from({ length: 2 }, (_, i) => ({ questionId: `q-MEDIUM-${i + 1}`, selectedAnswer: "A" })),
      ...Array.from({ length: 17 }, (_, i) => ({ questionId: `q-dummy-${i}`, selectedAnswer: "C" })),
    ];

    const result = evaluateModule1Performance(questions, answers, "RW", "ADAPTIVE");
    expect(result.rawCorrect).toBe(10);
    expect(result.weightedPct).toBeLessThan(0.63);
    expect(result.routedTier).toBe("EASY");
  });

  it("FIXED_HARD mode routes to HARD even with 0% on Module 1", () => {
    const questions = createMockQuestions(22, "EASY");
    const answers: AnswerForScoring[] = questions.map((q) => ({
      questionId: q.id,
      selectedAnswer: "Z", // all wrong
    }));

    const result = evaluateModule1Performance(questions, answers, "MATH", "FIXED_HARD");
    expect(result.rawCorrect).toBe(0);
    expect(result.routedTier).toBe("HARD");
  });

  it("FIXED_EASY mode routes to EASY even with 100% on Module 1", () => {
    const questions = createMockQuestions(22, "HARD");
    const answers: AnswerForScoring[] = questions.map((q) => ({
      questionId: q.id,
      selectedAnswer: "A", // all right
    }));

    const result = evaluateModule1Performance(questions, answers, "MATH", "FIXED_EASY");
    expect(result.rawCorrect).toBe(22);
    expect(result.routedTier).toBe("EASY");
  });

  it("scaled score ceiling: EASY Module 2 route never exceeds 610", () => {
    const allQuestions = [
      ...createMockQuestions(20, "EASY"),
      ...createMockQuestions(20, "MEDIUM"),
    ];
    // 100% correct answers
    const answers = allQuestions.map((q) => ({ questionId: q.id, selectedAnswer: "A" }));

    const score = calculateSectionScaledScore(allQuestions, answers, "EASY", "RW");
    expect(score).toBeLessThanOrEqual(610);
    expect(score).toBe(610);
  });

  it("scaled score ceiling: HARD Module 2 route scales up to 800", () => {
    const allQuestions = [
      ...createMockQuestions(20, "MEDIUM"),
      ...createMockQuestions(20, "HARD"),
    ];
    // 100% correct answers
    const answers = allQuestions.map((q) => ({ questionId: q.id, selectedAnswer: "A" }));

    const score = calculateSectionScaledScore(allQuestions, answers, "HARD", "RW");
    expect(score).toBe(800);
  });

  it("total score is properly capped between 400 and 1600", () => {
    expect(calculateTotalScore(200, 200)).toBe(400);
    expect(calculateTotalScore(800, 800)).toBe(1600);
    expect(calculateTotalScore(620, 750)).toBe(1370);
  });
});
