import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/api-utils", () => ({ ApiError: class ApiError extends Error {} }));

import { unreservedWhere, UNRESERVED_QUESTION_WHERE } from "@/lib/question-pool";
import { assembleDynamicModule2QuestionIds } from "@/lib/services/exam.service";

function makeTx(sizes = { EASY: 40, MEDIUM: 40, HARD: 40 }) {
  const calls: any[] = [];
  const tx = {
    question: {
      findMany: vi.fn(async (args: any) => {
        calls.push(args);
        const d = args.where.difficulty as "EASY" | "MEDIUM" | "HARD";
        return Array.from({ length: sizes[d] }, (_, i) => ({
          id: `${d}-${i}`,
          domain: "x",
        }));
      }),
    },
  };
  return { tx, calls };
}

describe("unreservedWhere", () => {
  it("forces moduleId null and published status", () => {
    const w = unreservedWhere({ section: "RW", moduleId: "x" } as any);
    expect(w.moduleId).toBeNull();
    expect(w.section).toBe("RW");
    expect(UNRESERVED_QUESTION_WHERE.status).toBe("PUBLISHED");
  });

  it("keeps id filters", () => {
    const w = unreservedWhere({ id: { in: ["a"] } });
    expect(w.id).toEqual({ in: ["a"] });
    expect(w.moduleId).toBeNull();
  });
});

describe("assembleDynamicModule2QuestionIds", () => {
  it("queries three pools, each excluding module questions", async () => {
    const { tx, calls } = makeTx();
    const ids = await assembleDynamicModule2QuestionIds(tx, "RW", "HARD", []);
    expect(calls).toHaveLength(3);
    for (const c of calls) expect(c.where.moduleId).toBeNull();
    expect(ids).toHaveLength(27);
  });

  it("honours a custom mix", async () => {
    const { tx } = makeTx();
    const ids = await assembleDynamicModule2QuestionIds(
      tx, "RW", "HARD", [], null, { EASY: 0, MEDIUM: 0.2, HARD: 0.8 }
    );
    expect(ids).toHaveLength(27);
    expect(ids.filter((i) => i.startsWith("HARD-")).length).toBeGreaterThanOrEqual(21);
  });

  it("default mix keeps existing HARD ratios (3/9/15 of 27)", async () => {
    const { tx } = makeTx();
    const ids = await assembleDynamicModule2QuestionIds(tx, "RW", "HARD", []);
    expect(ids.filter((i) => i.startsWith("EASY-"))).toHaveLength(3);
    expect(ids.filter((i) => i.startsWith("MEDIUM-"))).toHaveLength(9);
    expect(ids.filter((i) => i.startsWith("HARD-"))).toHaveLength(15);
  });
});
