import { beforeEach, describe, expect, it, vi } from "vitest";

const { create } = vi.hoisted(() => ({
  create: vi.fn(async (args: any) => ({ id: "r1", ...args?.data })),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { realSatScore: { create } } }));
vi.mock("@/lib/api-utils", () => ({
  ApiError: class ApiError extends Error {
    code: string;
    status: number;
    constructor(code: string, message: string, status: number) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));

import { createRealScore, isGuestEmail } from "@/lib/services/real-score.service";

const input = { testDate: "2026-01-10", rwScore: 650, mathScore: 700, totalScore: 1350 };

describe("real-score service", () => {
  beforeEach(() => create.mockClear());

  it("re-exports isGuestEmail", () => {
    expect(isGuestEmail("x@guest.switchprep.local")).toBe(true);
  });
  it("rejects guests with GUEST_FORBIDDEN and does not write", async () => {
    await expect(
      createRealScore({ id: "u1", email: "guest_1@guest.switchprep.local" }, input)
    ).rejects.toMatchObject({
      code: "GUEST_FORBIDDEN",
      status: 403,
      message: "Create a free account to save your real SAT score.",
    });
    expect(create).not.toHaveBeenCalled();
  });
  it("saves for registered users", async () => {
    const item: any = await createRealScore({ id: "u1", email: "a@example.com" }, input);
    expect(create).toHaveBeenCalledOnce();
    expect(item.userId).toBe("u1");
    expect(item.testDate).toEqual(new Date("2026-01-10T00:00:00Z"));
  });
});
