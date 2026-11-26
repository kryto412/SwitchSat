import { beforeEach, describe, expect, it, vi } from "vitest";

type MockToken = {
  id: string;
  email: string;
  tokenHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
};

const { mockState } = vi.hoisted(() => ({
  mockState: {
    token: null as MockToken | null,
    userVerifiedAt: null as Date | null,
    deletedAll: false,
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => null),
}));

vi.mock("@/lib/email", () => ({
  sendVerificationCodeEmail: vi.fn(async () => ({ delivered: true })),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    emailVerificationToken: {
      findFirst: vi.fn(async () => mockState.token),
      update: vi.fn(async ({ data }: { data: { attempts: number } }) => {
        if (mockState.token) {
          mockState.token.attempts = data.attempts;
        }
        return mockState.token;
      }),
      delete: vi.fn(async () => {
        mockState.token = null;
      }),
      deleteMany: vi.fn(async () => {
        mockState.token = null;
        mockState.deletedAll = true;
      }),
      create: vi.fn(async ({ data }: { data: Omit<MockToken, "id" | "createdAt"> }) => {
        mockState.token = {
          id: "tok-1",
          createdAt: new Date(),
          ...data,
        };
        return mockState.token;
      }),
    },
    user: {
      findUnique: vi.fn(async () => ({
        id: "user-1",
        emailVerified: mockState.userVerifiedAt,
      })),
      update: vi.fn(async ({ data }: { data: { emailVerified: Date } }) => {
        mockState.userVerifiedAt = data.emailVerified;
        return { id: "user-1", emailVerified: data.emailVerified };
      }),
    },
    $transaction: vi.fn(async (ops: Array<Promise<unknown>>) => Promise.all(ops)),
  },
}));

import {
  generateSixDigitCode,
  hashOtpCode,
  verifyOtpCodeForEmail,
  verifyOtpHash,
} from "../../src/lib/otp";

describe("6-Digit OTP Verification", () => {
  beforeEach(() => {
    mockState.token = null;
    mockState.userVerifiedAt = null;
    mockState.deletedAll = false;
  });

  it("generates 6-digit numeric codes and validates HMAC hashes", () => {
    const code = generateSixDigitCode();
    expect(code).toMatch(/^\d{6}$/);

    const hash = hashOtpCode("Student@Example.com", code);
    expect(verifyOtpHash(hash, "student@example.com", code)).toBe(true);
    expect(verifyOtpHash(hash, "student@example.com", "000000")).toBe(
      code === "000000"
    );
  });

  it("increments attempts on wrong code and locks out after 5 failed tries", async () => {
    const email = "student@satprep.com";
    mockState.token = {
      id: "tok-1",
      email,
      tokenHash: hashOtpCode(email, "482910"),
      attempts: 0,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      createdAt: new Date(),
    };

    for (let i = 1; i <= 4; i++) {
      await expect(verifyOtpCodeForEmail(email, "111111")).rejects.toMatchObject({
        code: "INVALID_CODE",
        status: 400,
      });
      expect(mockState.token?.attempts).toBe(i);
    }

    await expect(verifyOtpCodeForEmail(email, "111111")).rejects.toMatchObject({
      code: "TOO_MANY_ATTEMPTS",
      status: 429,
    });
    expect(mockState.token).toBeNull();
  });

  it("rejects expired codes (> 10 min)", async () => {
    const email = "student@satprep.com";
    mockState.token = {
      id: "tok-1",
      email,
      tokenHash: hashOtpCode(email, "482910"),
      attempts: 0,
      expiresAt: new Date(Date.now() - 1000),
      createdAt: new Date(),
    };

    await expect(verifyOtpCodeForEmail(email, "482910")).rejects.toMatchObject({
      code: "CODE_EXPIRED",
      status: 400,
    });
    expect(mockState.token).toBeNull();
  });

  it("marks user emailVerified and deletes tokens on valid code", async () => {
    const email = "student@satprep.com";
    mockState.token = {
      id: "tok-1",
      email,
      tokenHash: hashOtpCode(email, "482910"),
      attempts: 0,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      createdAt: new Date(),
    };

    const res = await verifyOtpCodeForEmail(email, "482910");
    expect(res).toEqual({ success: true });
    expect(mockState.userVerifiedAt).toBeInstanceOf(Date);
    expect(mockState.deletedAll).toBe(true);
  });
});
