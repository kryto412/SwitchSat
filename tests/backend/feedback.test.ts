import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn(async (args: unknown) => ({ id: "fb_1", args }));
vi.mock("@/lib/prisma", () => ({
  prisma: { feedback: { create: (args: unknown) => create(args) } },
}));

import { feedbackInputSchema } from "../../src/lib/feedback";
import { createFeedback, sanitizePagePath } from "../../src/lib/services/feedback.service";

const valid = {
  kind: "PROBLEM",
  category: "answer",
  message: "The answer key for question 14 says B but C is correct.",
};

describe("feedback input validation", () => {
  it("accepts a problem report with a matching category", () => {
    expect(feedbackInputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a category that belongs to the other kind", () => {
    const r = feedbackInputSchema.safeParse({ ...valid, kind: "IDEA", category: "answer" });
    expect(r.success).toBe(false);
  });

  it("rejects messages that are too short or too long", () => {
    expect(feedbackInputSchema.safeParse({ ...valid, message: "  bad  " }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ ...valid, message: "x".repeat(2001) }).success).toBe(false);
  });

  it("treats an empty email as no email and rejects a malformed one", () => {
    const empty = feedbackInputSchema.safeParse({ ...valid, contactEmail: "" });
    expect(empty.success && empty.data.contactEmail).toBeUndefined();
    expect(feedbackInputSchema.safeParse({ ...valid, contactEmail: "not-an-email" }).success).toBe(false);
  });
});

describe("sanitizePagePath", () => {
  it("keeps only the path, dropping query strings and fragments", () => {
    expect(sanitizePagePath("/reset-password?token=secret#x")).toBe("/reset-password");
    expect(sanitizePagePath("/results/abc")).toBe("/results/abc");
  });

  it("rejects values that are not site paths", () => {
    expect(sanitizePagePath("https://evil.example/x")).toBeNull();
    expect(sanitizePagePath(undefined)).toBeNull();
  });
});

describe("createFeedback", () => {
  beforeEach(() => create.mockClear());

  it("stores a contact email only for signed-out reporters", async () => {
    const input = feedbackInputSchema.parse({ ...valid, contactEmail: "a@b.co", pagePath: "/practice?x=1" });

    await createFeedback(input, { userId: "user_1", userAgent: "UA" });
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user_1", contactEmail: null, pagePath: "/practice" }),
      })
    );

    await createFeedback(input, { userId: null, userAgent: null });
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: null, contactEmail: "a@b.co" }) })
    );
  });
});
