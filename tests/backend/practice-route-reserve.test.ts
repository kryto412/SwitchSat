import { beforeEach, describe, expect, it, vi } from "vitest";

const qFindMany = vi.fn();
const qFindUnique = vi.fn();
const aFindMany = vi.fn();
const aCreate = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => ({ user: { id: "u1" } })) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    question: { findMany: (a: any) => qFindMany(a), findUnique: (a: any) => qFindUnique(a) },
    userAnswer: { findMany: (a: any) => aFindMany(a), create: (a: any) => aCreate(a) },
  },
}));
vi.mock("@/lib/api-utils", async () => {
  const { NextResponse } = await import("next/server");
  class ApiError extends Error {}
  return {
    ApiError,
    apiError: (code: string, message: string, status = 400) =>
      NextResponse.json({ error: message, code }, { status }),
  };
});

import { GET, POST } from "@/app/api/practice/route";

beforeEach(() => {
  vi.clearAllMocks();
  aFindMany.mockResolvedValue([]);
  qFindMany.mockResolvedValue([]);
});

describe("practice GET reserve", () => {
  it("only draws unreserved published questions", async () => {
    await GET(new Request("http://x/api/practice?section=RW&status=UNSEEN"));
    const where = qFindMany.mock.calls[0][0].where;
    expect(where.moduleId).toBeNull();
    expect(where.status).toBe("PUBLISHED");
    expect(where.section).toBe("RW");
  });
});

function post(questionId: string) {
  return POST(
    new Request("http://x/api/practice", {
      method: "POST",
      body: JSON.stringify({ questionId, selectedAnswer: "A" }),
    })
  );
}

const base = { id: "q", questionType: "MCQ", correctAnswer: "B", explanation: "e" };

describe("practice POST reserve", () => {
  it("404s for a module-reserved question without leaking the answer", async () => {
    qFindUnique.mockResolvedValue({ ...base, moduleId: "m1", status: "PUBLISHED" });
    const res = await post("q");
    expect(res.status).toBe(404);
    expect(JSON.stringify(await res.json())).not.toContain("correctAnswer");
    expect(aCreate).not.toHaveBeenCalled();
  });

  it("404s for an unpublished question", async () => {
    qFindUnique.mockResolvedValue({ ...base, moduleId: null, status: "DRAFT" });
    expect((await post("q")).status).toBe(404);
  });

  it("grades an unreserved published question", async () => {
    qFindUnique.mockResolvedValue({ ...base, moduleId: null, status: "PUBLISHED" });
    const res = await post("q");
    expect(res.status).toBe(200);
    expect((await res.json()).correctAnswer).toBe("B");
  });
});
