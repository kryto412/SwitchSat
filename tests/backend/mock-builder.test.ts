import { describe, it, expect } from "vitest";
import {
  planMocks,
  maxMockCount,
  PER_MODULE_MIX,
  DOMAIN_BLUEPRINT,
  type PoolQuestion,
} from "@/lib/mock-builder";

const DIFFS = ["EASY", "MEDIUM", "HARD"] as const;

function fakePool(perBucket: number, opts: { halfAnswered?: boolean } = {}): PoolQuestion[] {
  const out: PoolQuestion[] = [];
  for (const section of ["RW", "MATH"] as const) {
    const domains = Object.keys(DOMAIN_BLUEPRINT[section]);
    for (const difficulty of DIFFS) {
      for (let i = 0; i < perBucket; i++) {
        out.push({
          id: `${section}-${difficulty}-${i}`,
          section,
          domain: domains[i % domains.length],
          difficulty,
          questionType: section === "MATH" && i % 3 === 0 ? "SPR" : "MCQ",
          answerCount: opts.halfAnswered ? (Math.floor(i / 4) % 2 === 0 ? 0 : 5) : i % 4,
        });
      }
    }
  }
  return out;
}

const modSize = (s: "RW" | "MATH", t: "BASE" | "EASY" | "HARD") =>
  DIFFS.reduce((n, d) => n + PER_MODULE_MIX[s][t][d], 0);

describe("planMocks", () => {
  const pool = fakePool(200);
  const mocks = planMocks(pool, 3, 42);
  const byId = new Map(pool.map((q) => [q.id, q]));

  it("no question used twice across all mocks", () => {
    const ids = mocks.flat().flatMap((m) => m.questionIds);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("module sizes and difficulty quotas match PER_MODULE_MIX exactly when pool is ample", () => {
    for (const mock of mocks) {
      expect(mock).toHaveLength(6);
      for (const mod of mock) {
        expect(mod.questionIds).toHaveLength(modSize(mod.section, mod.tier));
        for (const d of DIFFS) {
          const n = mod.questionIds.filter((id) => byId.get(id)!.difficulty === d).length;
          expect(n).toBe(PER_MODULE_MIX[mod.section][mod.tier][d]);
        }
      }
    }
  });

  it("domain counts within ±2 of blueprint per module", () => {
    for (const mod of mocks.flat()) {
      const size = mod.questionIds.length;
      for (const [domain, w] of Object.entries(DOMAIN_BLUEPRINT[mod.section])) {
        const n = mod.questionIds.filter((id) => byId.get(id)!.domain === domain).length;
        expect(Math.abs(n - w * size)).toBeLessThanOrEqual(2);
      }
    }
  });

  it("math modules carry at least 4 SPR when pool has enough", () => {
    for (const mod of mocks.flat().filter((m) => m.section === "MATH")) {
      const spr = mod.questionIds.filter((id) => byId.get(id)!.questionType === "SPR").length;
      expect(spr).toBeGreaterThanOrEqual(4);
    }
  });

  it("prefers least-answered questions", () => {
    const p = fakePool(100, { halfAnswered: true });
    const lookup = new Map(p.map((q) => [q.id, q]));
    const plan = planMocks(p, 1, 7);
    for (const id of plan.flat().flatMap((m) => m.questionIds)) {
      expect(lookup.get(id)!.answerCount).toBe(0);
    }
  });

  it("same seed → same plan", () => {
    expect(planMocks(pool, 2, 99)).toEqual(planMocks(pool, 2, 99));
    expect(planMocks(pool, 2, 99)).not.toEqual(planMocks(pool, 2, 100));
  });

  it("RW order follows domain order", () => {
    const order = Object.keys(DOMAIN_BLUEPRINT.RW);
    for (const mod of mocks.flat().filter((m) => m.section === "RW")) {
      const ranks = mod.questionIds.map((id) => order.indexOf(byId.get(id)!.domain));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it("throws naming the bucket and mock number when a bucket runs short", () => {
    const small = fakePool(40).filter((q) => !(q.section === "RW" && q.difficulty === "HARD" && Number(q.id.split("-")[2]) >= 30));
    expect(() => planMocks(small, 2, 1)).toThrow(/RW:HARD.*mock 2/);
  });
});

describe("maxMockCount", () => {
  const totals = (n: number) => {
    const t: Record<string, number> = {};
    for (const s of ["RW", "MATH"]) for (const d of DIFFS) t[`${s}:${d}`] = n;
    return t;
  };

  it("is limited by per-mock need against half of the total", () => {
    const t = totals(10000);
    t["RW:HARD"] = 600;
    expect(maxMockCount(t, {})).toBe(11);
  });

  it("returns 0 when already assigned eats the budget", () => {
    const t = totals(10000);
    t["RW:HARD"] = 600;
    expect(maxMockCount(t, { "RW:HARD": 290 })).toBe(0);
  });

  it("never exceeds the cap and returns 0 for missing keys", () => {
    expect(maxMockCount(totals(100000), {})).toBe(20);
    expect(maxMockCount(totals(100000), {}, 5)).toBe(5);
    expect(maxMockCount({}, {})).toBe(0);
  });
});
