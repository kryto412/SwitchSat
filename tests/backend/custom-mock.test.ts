import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ prisma: {} as any }));
vi.mock("@/lib/prisma", () => db);
vi.mock("@/lib/api-utils", () => ({
  ApiError: class ApiError extends Error {
    constructor(public code: string, message: string, public status = 400) {
      super(message);
    }
  },
}));

import { customMixFor, pickByMix, type CustomLevel } from "@/lib/custom-mock";
import { startCustomMock } from "@/lib/services/custom-mock.service";
import { getAttemptState, submitAttemptStage } from "@/lib/services/exam.service";
import { lookupScaledScore } from "@/lib/score-curves";

function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function pool(counts: { EASY: number; MEDIUM: number; HARD: number }, prefix = "") {
  return (["EASY", "MEDIUM", "HARD"] as const).flatMap((d) =>
    Array.from({ length: counts[d] }, (_, i) => ({ id: `${prefix}${d}-${i}`, difficulty: d }))
  );
}

describe("customMixFor", () => {
  it("returns the exact level table", () => {
    expect(customMixFor("EASY")).toEqual({
      m1: { EASY: 0.6, MEDIUM: 0.3, HARD: 0.1 },
      route: "FIXED_EASY",
      m2: null,
    });
    expect(customMixFor("STANDARD")).toEqual({
      m1: { EASY: 0.33, MEDIUM: 0.34, HARD: 0.33 },
      route: "ADAPTIVE",
      m2: null,
    });
    expect(customMixFor("DIFFICULT")).toEqual({
      m1: { EASY: 0.15, MEDIUM: 0.35, HARD: 0.5 },
      route: "FIXED_HARD",
      m2: null,
    });
    expect(customMixFor("CHALLENGE")).toEqual({
      m1: { EASY: 0, MEDIUM: 0.3, HARD: 0.7 },
      route: "FIXED_HARD",
      m2: { EASY: 0, MEDIUM: 0.2, HARD: 0.8 },
    });
  });

  it("every mix sums to 1 (±0.01)", () => {
    for (const level of ["EASY", "STANDARD", "DIFFICULT", "CHALLENGE"] as CustomLevel[]) {
      const { m1, m2 } = customMixFor(level);
      for (const mix of [m1, m2].filter(Boolean)) {
        const sum = mix!.EASY + mix!.MEDIUM + mix!.HARD;
        expect(Math.abs(sum - 1)).toBeLessThanOrEqual(0.01);
      }
    }
  });
});

describe("pickByMix", () => {
  it("spills a short HARD bucket into MEDIUM, never EASY (CHALLENGE m1)", () => {
    const ids = pickByMix(
      pool({ EASY: 30, MEDIUM: 30, HARD: 5 }),
      27,
      customMixFor("CHALLENGE").m1,
      new Set(),
      seeded()
    );
    expect(ids).toHaveLength(27);
    expect(new Set(ids).size).toBe(27);
    expect(ids.filter((i) => i.startsWith("HARD-"))).toHaveLength(5);
    expect(ids.filter((i) => i.startsWith("MEDIUM-"))).toHaveLength(22);
    expect(ids.filter((i) => i.startsWith("EASY-"))).toHaveLength(0);
  });

  it("spills to the nearest harder bucket before easier", () => {
    const ids = pickByMix(
      pool({ EASY: 2, MEDIUM: 20, HARD: 20 }),
      10,
      { EASY: 0.6, MEDIUM: 0.3, HARD: 0.1 },
      new Set(),
      seeded()
    );
    // EASY target 6, only 2 available -> 4 spill to MEDIUM (3 + 4 = 7), HARD 1
    expect(ids.filter((i) => i.startsWith("EASY-"))).toHaveLength(2);
    expect(ids.filter((i) => i.startsWith("MEDIUM-"))).toHaveLength(7);
    expect(ids.filter((i) => i.startsWith("HARD-"))).toHaveLength(1);
  });

  it("prefers unseen questions", () => {
    const p = pool({ EASY: 0, MEDIUM: 0, HARD: 10 });
    const seen = new Set(p.slice(0, 7).map((q) => q.id));
    const ids = pickByMix(p, 3, { EASY: 0, MEDIUM: 0, HARD: 1 }, seen, seeded());
    expect(ids).toHaveLength(3);
    for (const id of ids) expect(seen.has(id)).toBe(false);
  });

  it("falls back to seen questions once unseen run out", () => {
    const p = pool({ EASY: 0, MEDIUM: 0, HARD: 10 });
    const seen = new Set(p.slice(0, 7).map((q) => q.id));
    const ids = pickByMix(p, 5, { EASY: 0, MEDIUM: 0, HARD: 1 }, seen, seeded());
    expect(ids.filter((i) => !seen.has(i))).toHaveLength(3);
    expect(ids).toHaveLength(5);
  });

  it("returns fewer than size only when the pool is smaller", () => {
    expect(pickByMix(pool({ EASY: 1, MEDIUM: 1, HARD: 1 }), 27, customMixFor("STANDARD").m1, new Set(), seeded())).toHaveLength(3);
  });

  it("returns [] for an empty pool", () => {
    expect(pickByMix([], 27, customMixFor("STANDARD").m1, new Set(), seeded())).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// In-memory prisma fake for the service and stage-flow tests
// ---------------------------------------------------------------------------

type Q = {
  id: string;
  section: "RW" | "MATH";
  difficulty: "EASY" | "MEDIUM" | "HARD";
  questionType: string;
  correctAnswer: string;
  status: string;
  moduleId: string | null;
};

function makeDb(questions: Q[]) {
  const attempts = new Map<string, any>();
  const answers: any[] = [];

  const matchQuestion = (q: Q, where: any = {}) => {
    if (where.id?.in && !where.id.in.includes(q.id)) return false;
    if (where.id?.notIn && where.id.notIn.includes(q.id)) return false;
    if (where.section && q.section !== where.section) return false;
    if (where.difficulty && q.difficulty !== where.difficulty) return false;
    if (where.status && q.status !== where.status) return false;
    if (where.domain?.in && !where.domain.in.includes((q as { domain?: string }).domain)) return false;
    if ("moduleId" in where && q.moduleId !== where.moduleId) return false;
    return true;
  };

  const client: any = {
    question: {
      findMany: vi.fn(async ({ where }: any) => questions.filter((q) => matchQuestion(q, where))),
    },
    userAnswer: {
      findMany: vi.fn(async ({ where }: any) =>
        answers.filter(
          (a) =>
            (!where.attemptId || a.attemptId === where.attemptId) &&
            (!where.userId || a.userId === where.userId)
        )
      ),
      upsert: vi.fn(async ({ where, update, create }: any) => {
        const key = where.attemptId_questionId;
        const existing = answers.find(
          (a) => a.attemptId === key.attemptId && a.questionId === key.questionId
        );
        if (existing) Object.assign(existing, update);
        else answers.push({ ...create });
      }),
    },
    testAttempt: {
      create: vi.fn(async ({ data }: any) => {
        const row = { id: "att-1", answers: [], exam: null, ...data };
        attempts.set(row.id, row);
        return row;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const row = attempts.get(where.id);
        if (!row) return null;
        return {
          ...row,
          exam: null,
          answers: answers.filter((a) => a.attemptId === row.id),
        };
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const row = attempts.get(where.id);
        if (!row || (where.currentStage && row.currentStage !== where.currentStage)) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      }),
      count: vi.fn(async () => 0),
    },
    module: { findFirst: vi.fn(async () => null) },
    $transaction: vi.fn(async (fn: any) => fn(client)),
  };

  return { client, attempts, answers };
}

function bank(): Q[] {
  const out: Q[] = [];
  for (const section of ["RW", "MATH"] as const) {
    for (const difficulty of ["EASY", "MEDIUM", "HARD"] as const) {
      for (let i = 0; i < 60; i++) {
        out.push({
          id: `${section}-${difficulty}-${i}`,
          section,
          difficulty,
          questionType: "MCQ",
          correctAnswer: "A",
          status: "PUBLISHED",
          moduleId: null,
        });
      }
    }
    // reserved exam-module questions must never be drawn
    out.push({
      id: `${section}-RESERVED`,
      section,
      difficulty: "HARD",
      questionType: "MCQ",
      correctAnswer: "A",
      status: "PUBLISHED",
      moduleId: "mod-1",
    });
  }
  return out;
}

describe("startCustomMock", () => {
  let fake: ReturnType<typeof makeDb>;
  beforeEach(() => {
    fake = makeDb(bank());
    db.prisma = fake.client;
  });

  it("creates a CUSTOM_MOCK with module 1 ids for both sections", async () => {
    const attempt = await startCustomMock("u1", { level: "CHALLENGE", examMode: "STRICT" });
    expect(attempt.attemptType).toBe("CUSTOM_MOCK");
    expect(attempt.examId).toBeNull();
    expect(attempt.customDifficulty).toBe("CHALLENGE");
    expect(attempt.module2Mode).toBe("FIXED_HARD");
    expect(attempt.currentStage).toBe("RW_M1");
    const rw = JSON.parse(attempt.rwModule1QuestionIdsJson!);
    const math = JSON.parse(attempt.mathModule1QuestionIdsJson!);
    expect(rw).toHaveLength(27);
    expect(math).toHaveLength(22);
    expect(rw.every((id: string) => id.startsWith("RW-") && id !== "RW-RESERVED")).toBe(true);
    expect(math.every((id: string) => id.startsWith("MATH-") && id !== "MATH-RESERVED")).toBe(true);
    expect(rw.some((id: string) => id.includes("EASY"))).toBe(false);
  });

  it("throws NO_QUESTIONS when a section pool is empty", async () => {
    fake = makeDb(bank().filter((q) => q.section === "RW"));
    db.prisma = fake.client;
    await expect(
      startCustomMock("u1", { level: "STANDARD", examMode: "STRICT" })
    ).rejects.toMatchObject({ code: "NO_QUESTIONS", status: 404 });
  });
});

describe("CUSTOM_MOCK stage flow", () => {
  it("walks RW_M1 -> RW_M2 -> BREAK -> MATH_M1 -> MATH_M2 -> DONE", async () => {
    const fake = makeDb(bank());
    db.prisma = fake.client;
    const attempt = await startCustomMock("u1", { level: "CHALLENGE", examMode: "STRICT" });
    const rwM1 = JSON.parse(attempt.rwModule1QuestionIdsJson!);
    const mathM1 = JSON.parse(attempt.mathModule1QuestionIdsJson!);

    // M1 questions are served from the custom JSON field
    const state1 = await getAttemptState(attempt.id, "u1", null);
    expect(state1.questions.map((q: any) => q.id)).toEqual(rwM1);
    expect(state1.activeModule?.moduleNumber).toBe(1);

    // answer every RW M1 question correctly
    for (const id of rwM1) {
      fake.answers.push({ attemptId: attempt.id, userId: "u1", questionId: id, selectedAnswer: "A" });
    }
    const r1 = await submitAttemptStage(attempt.id, "u1", "RW_M1");
    expect(r1.routedTier).toBe("HARD");
    const afterRw1 = fake.attempts.get(attempt.id);
    expect(afterRw1.currentStage).toBe("RW_M2");
    const rwM2 = JSON.parse(afterRw1.rwModule2QuestionIdsJson);
    expect(rwM2).toHaveLength(27);
    expect(rwM2.some((id: string) => rwM1.includes(id))).toBe(false);
    // CHALLENGE m2 mix: 0/.20/.80 -> no EASY
    expect(rwM2.some((id: string) => id.includes("EASY"))).toBe(false);
    expect(rwM2.includes("RW-RESERVED")).toBe(false);

    const state2 = await getAttemptState(attempt.id, "u1", null);
    expect(state2.questions).toHaveLength(27);

    await submitAttemptStage(attempt.id, "u1", "RW_M2");
    expect(fake.attempts.get(attempt.id).currentStage).toBe("BREAK");

    await submitAttemptStage(attempt.id, "u1", "BREAK");
    const afterBreak = fake.attempts.get(attempt.id);
    expect(afterBreak.currentStage).toBe("MATH_M1");
    expect(afterBreak.stageTimeRemainingSec).toBe(2100);

    const state3 = await getAttemptState(attempt.id, "u1", null);
    expect(state3.questions.map((q: any) => q.id)).toEqual(mathM1);

    await submitAttemptStage(attempt.id, "u1", "MATH_M1");
    const afterMath1 = fake.attempts.get(attempt.id);
    expect(afterMath1.currentStage).toBe("MATH_M2");
    expect(afterMath1.mathModule2Tier).toBe("HARD"); // FIXED_HARD route
    const mathM2 = JSON.parse(afterMath1.mathModule2QuestionIdsJson);
    expect(mathM2).toHaveLength(22);
    expect(mathM2.some((id: string) => mathM1.includes(id))).toBe(false);

    await submitAttemptStage(attempt.id, "u1", "MATH_M2");
    const done = fake.attempts.get(attempt.id);
    expect(done.currentStage).toBe("DONE");
    expect(done.status).toBe("COMPLETED");
    expect(done.scoreKind).toBe("PRACTICE");
    expect(done.scoreCurveVersion).toBeTruthy();
    // scored over M1 + M2: 27/54 RW correct, 0/44 Math correct, both HARD route
    expect(done.rwScore).toBe(lookupScaledScore("RW", "HARD", 27, 54));
    expect(done.mathScore).toBe(lookupScaledScore("MATH", "HARD", 0, 44));
    expect(done.totalScore).toBe(done.rwScore + done.mathScore);

    // every M1 and M2 question was graded
    const graded = fake.answers.filter((a) => a.isCorrect !== undefined).map((a) => a.questionId);
    for (const id of [...rwM1, ...rwM2, ...mathM1, ...mathM2]) expect(graded).toContain(id);
  });
});

describe("CUSTOM_MOCK Module 2 with a small HARD bank", () => {
  it("CHALLENGE RW M2 spills the HARD shortage into MEDIUM, never EASY", async () => {
    for (let run = 0; run < 10; run++) {
      // 25 RW HARD: M1 takes 19, leaving 6 for an M2 that wants 22 HARD
      const fake = makeDb(
        bank().filter(
          (q) =>
            !(q.section === "RW" && q.difficulty === "HARD" && Number(q.id.split("-")[2]) >= 25)
        )
      );
      db.prisma = fake.client;
      const attempt = await startCustomMock("u1", { level: "CHALLENGE", examMode: "STRICT" });
      const rwM1: string[] = JSON.parse(attempt.rwModule1QuestionIdsJson!);
      await submitAttemptStage(attempt.id, "u1", "RW_M1");
      const rwM2: string[] = JSON.parse(fake.attempts.get(attempt.id).rwModule2QuestionIdsJson);
      expect(rwM2).toHaveLength(27);
      expect(new Set(rwM2).size).toBe(27);
      expect(rwM2.some((id) => rwM1.includes(id))).toBe(false);
      expect(rwM2.filter((id) => id.includes("EASY"))).toHaveLength(0);
      expect(rwM2.filter((id) => id.includes("HARD"))).toHaveLength(6);
    }
  });
});

describe("CUSTOM_MOCK options", () => {
  it("runs a short, extra-time, Math-only mock and ends after Math", async () => {
    const fake = makeDb(bank());
    db.prisma = fake.client;
    const attempt = await startCustomMock("u1", {
      level: "STANDARD",
      examMode: "FLEXIBLE",
      section: "MATH",
      length: "HALF",
      timing: "EXTENDED",
    });
    expect(attempt.currentStage).toBe("MATH_M1");
    expect(attempt.singleModuleSection).toBe("MATH");
    expect(attempt.rwModule1QuestionIdsJson).toBeNull();
    expect(JSON.parse(attempt.mathModule1QuestionIdsJson!)).toHaveLength(11);
    expect(attempt.stageTimeRemainingSec).toBe(1575); // 35 min / 2 * 1.5

    await submitAttemptStage(attempt.id, "u1", "MATH_M1");
    const mid = fake.attempts.get(attempt.id);
    expect(JSON.parse(mid.mathModule2QuestionIdsJson)).toHaveLength(11);
    expect(mid.stageTimeRemainingSec).toBe(1575);

    await submitAttemptStage(attempt.id, "u1", "MATH_M2");
    const done = fake.attempts.get(attempt.id);
    expect(done.status).toBe("COMPLETED");
    expect(done.mathScore).not.toBeNull();
    expect(done.rwScore).toBeNull();
    expect(done.totalScore).toBeNull();
  });

  it("ends after Reading & Writing when only that section is chosen", async () => {
    const fake = makeDb(bank());
    db.prisma = fake.client;
    const attempt = await startCustomMock("u1", { level: "STANDARD", examMode: "FLEXIBLE", section: "RW" });
    await submitAttemptStage(attempt.id, "u1", "RW_M1");
    await submitAttemptStage(attempt.id, "u1", "RW_M2");
    const done = fake.attempts.get(attempt.id);
    expect(done.currentStage).toBe("DONE");
    expect(done.rwScore).not.toBeNull();
    expect(done.mathScore).toBeNull();
  });

  it("never auto-submits an untimed mock", async () => {
    const fake = makeDb(bank());
    db.prisma = fake.client;
    const attempt = await startCustomMock("u1", { level: "STANDARD", examMode: "FLEXIBLE", timing: "UNTIMED" });
    fake.attempts.get(attempt.id).stageStartedAt = new Date(Date.now() - 24 * 3600 * 1000);
    const state = await getAttemptState(attempt.id, "u1", null);
    expect(state.attempt.currentStage).toBe("RW_M1");
    expect(state.attempt.untimed).toBe(true);
  });

  it("draws both modules only from the chosen skill areas", async () => {
    const tagged = bank().map((q, i) => ({
      ...q,
      domain: q.section === "RW" ? "Information and Ideas" : i % 2 ? "Algebra" : "Advanced Math",
    }));
    const fake = makeDb(tagged);
    db.prisma = fake.client;
    const attempt = await startCustomMock("u1", {
      level: "STANDARD",
      examMode: "FLEXIBLE",
      section: "MATH",
      domains: ["Algebra"],
    });
    const m1: string[] = JSON.parse(attempt.mathModule1QuestionIdsJson!);
    await submitAttemptStage(attempt.id, "u1", "MATH_M1");
    const m2: string[] = JSON.parse(fake.attempts.get(attempt.id).mathModule2QuestionIdsJson);
    const byId = new Map(tagged.map((q) => [q.id, q.domain]));
    expect([...m1, ...m2].every((id) => byId.get(id) === "Algebra")).toBe(true);
    expect(m2).toHaveLength(22);
  });
});
