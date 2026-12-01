import { describe, expect, it } from "vitest";
import { gatherSections, recomputeAttemptScores } from "@/lib/rescore";
import type { GradableQuestion } from "@/lib/scoring";

const mk = (prefix: string, n: number): GradableQuestion[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i}`,
    questionType: "MCQ",
    correctAnswer: "A",
    difficulty: "MEDIUM",
  }));
const correct = (qs: GradableQuestion[]) =>
  qs.map((q) => ({ questionId: q.id, selectedAnswer: "A" }));

describe("recomputeAttemptScores", () => {
  it("full mock all correct HARD/HARD -> 800/800/1600", () => {
    const rw = mk("rw", 54);
    const math = mk("m", 44);
    const r = recomputeAttemptScores({
      attemptType: "FULL_MOCK",
      singleModuleSection: null,
      sections: [
        { section: "RW", tier: "HARD", questions: rw },
        { section: "MATH", tier: "HARD", questions: math },
      ],
      answers: [...correct(rw), ...correct(math)],
    });
    expect(r).toEqual({ ok: true, rwScore: 800, mathScore: 800, totalScore: 1600 });
  });

  it("single-module RW 27/27 HARD -> rw 800, no math or total", () => {
    const rw = mk("rw", 27);
    const r = recomputeAttemptScores({
      attemptType: "SINGLE_MODULE",
      singleModuleSection: "RW",
      sections: [{ section: "RW", tier: "HARD", questions: rw }],
      answers: correct(rw),
    });
    expect(r).toEqual({ ok: true, rwScore: 800, mathScore: null, totalScore: null });
  });

  it("missing tier fails with a tier reason", () => {
    const r = recomputeAttemptScores({
      attemptType: "SINGLE_MODULE",
      singleModuleSection: "RW",
      sections: [{ section: "RW", tier: null, questions: mk("rw", 27) }],
      answers: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/tier/);
  });

  it("no questions fails", () => {
    const r = recomputeAttemptScores({
      attemptType: "FULL_MOCK",
      singleModuleSection: null,
      sections: [
        { section: "RW", tier: "HARD", questions: [] },
        { section: "MATH", tier: "HARD", questions: mk("m", 44) },
      ],
      answers: [],
    });
    expect(r.ok).toBe(false);
  });
});

describe("gatherSections", () => {
  const modules = [
    { section: "RW", moduleNumber: 1, difficultyTier: "BASE", questions: mk("a", 27) },
    { section: "RW", moduleNumber: 2, difficultyTier: "HARD", questions: mk("b", 27) },
    { section: "MATH", moduleNumber: 1, difficultyTier: "BASE", questions: mk("c", 22) },
    { section: "MATH", moduleNumber: 2, difficultyTier: "HARD", questions: mk("d", 22) },
  ];
  const empty = {
    singleModuleSection: null,
    singleModuleTier: null,
    customQuestionIdsJson: null,
    rwModule1QuestionIdsJson: null,
    mathModule1QuestionIdsJson: null,
    rwModule2QuestionIdsJson: null,
    mathModule2QuestionIdsJson: null,
    rwModule2Tier: null,
    mathModule2Tier: null,
    modules,
    questionsById: new Map<string, GradableQuestion>(),
    answers: [],
  };

  it("full mock uses exam modules by stored tier", () => {
    const g = gatherSections({
      ...empty,
      attemptType: "FULL_MOCK",
      rwModule2Tier: "HARD",
      mathModule2Tier: "HARD",
    });
    expect(g.ok).toBe(true);
    if (g.ok) {
      expect(g.sections[0].questions).toHaveLength(54);
      expect(g.sections[1].questions).toHaveLength(44);
      expect(g.sections[0].tier).toBe("HARD");
    }
  });

  it("single module derives BASE tier from correct count", () => {
    const qs = mk("s", 27);
    const g = gatherSections({
      ...empty,
      attemptType: "SINGLE_MODULE",
      singleModuleSection: "RW",
      singleModuleTier: "BASE",
      customQuestionIdsJson: JSON.stringify(qs.map((q) => q.id)),
      questionsById: new Map(qs.map((q) => [q.id, q])),
      answers: correct(qs),
    });
    expect(g.ok).toBe(true);
    if (g.ok) expect(g.sections).toEqual([{ section: "RW", tier: "HARD", questions: qs }]);
  });

  it("full mock with no stored tier yields null tier so rescore skips it", () => {
    const g = gatherSections({ ...empty, attemptType: "FULL_MOCK" });
    expect(g.ok).toBe(true);
    if (g.ok) {
      const r = recomputeAttemptScores({
        attemptType: "FULL_MOCK",
        singleModuleSection: null,
        sections: g.sections,
        answers: [],
      });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toMatch(/tier/);
    }
  });
});
