import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { testAttempt: { findUnique } } }));
vi.mock("@/lib/api-utils", () => ({
  ApiError: class ApiError extends Error {
    constructor(public code: string, message: string, public status = 400) {
      super(message);
    }
  },
}));

import { getAttemptResults } from "@/lib/services/analytics.service";

function attempt(status: string) {
  return {
    id: "a1",
    userId: "u1",
    status,
    attemptType: "FULL_TEST",
    customQuestionIdsJson: null,
    exam: {},
    answers: [],
  };
}

beforeEach(() => vi.clearAllMocks());

describe("getAttemptResults while in progress", () => {
  it("409s for the owner of an in-progress attempt", async () => {
    findUnique.mockResolvedValue(attempt("IN_PROGRESS"));
    await expect(getAttemptResults("a1", "u1", "STUDENT")).rejects.toMatchObject({
      code: "ATTEMPT_NOT_COMPLETE",
      status: 409,
    });
  });

  it("still 404s for another user's attempt", async () => {
    findUnique.mockResolvedValue(attempt("IN_PROGRESS"));
    await expect(getAttemptResults("a1", "u2", "STUDENT")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("does not block an admin", async () => {
    findUnique.mockResolvedValue(attempt("IN_PROGRESS"));
    const out = await getAttemptResults("a1", "admin", "ADMIN").catch((e) => e);
    expect(out?.code).not.toBe("ATTEMPT_NOT_COMPLETE");
  });
});
