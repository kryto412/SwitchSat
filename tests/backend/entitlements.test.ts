import { describe, expect, it } from "vitest";
import {
  checkDailyPracticeQuota,
  checkDailyTutorQuota,
  getEntitlements,
  shouldResetDailyQuota,
} from "@/lib/entitlements";

describe("Entitlements & Quotas", () => {
  it("grants expected limits for FREE, PRO, and ADMIN", () => {
    const free = getEntitlements("STUDENT", "FREE");
    expect(free.maxDiagnosticAttempts).toBe(2);
    expect(free.dailyPracticeLimit).toBe(15);
    expect(free.dailyTutorMessagesLimit).toBe(5);
    expect(free.canAccessProExams).toBe(false);

    const pro = getEntitlements("STUDENT", "PRO");
    expect(pro.maxDiagnosticAttempts).toBeNull();
    expect(pro.dailyPracticeLimit).toBeNull();
    expect(pro.dailyTutorMessagesLimit).toBe(100);
    expect(pro.canAccessProExams).toBe(true);

    const admin = getEntitlements("ADMIN", "FREE");
    expect(admin.maxDiagnosticAttempts).toBeNull();
    expect(admin.dailyPracticeLimit).toBeNull();
    expect(admin.dailyTutorMessagesLimit).toBeNull();
    expect(admin.canAccessProExams).toBe(true);
  });

  it("enforces daily 15-question practice cap for FREE and unlimited for PRO", () => {
    const free = getEntitlements("STUDENT", "FREE");
    expect(checkDailyPracticeQuota(free, 10, 5)).toEqual({
      allowed: true,
      remaining: 5,
    });
    expect(checkDailyPracticeQuota(free, 12, 5)).toEqual({
      allowed: false,
      remaining: 3,
    });

    const pro = getEntitlements("STUDENT", "PRO");
    expect(checkDailyPracticeQuota(pro, 500, 30)).toEqual({
      allowed: true,
      remaining: null,
    });
  });

  it("enforces daily AI Tutor quotas (5 FREE vs 100 PRO)", () => {
    const free = getEntitlements("STUDENT", "FREE");
    expect(checkDailyTutorQuota(free, 4).allowed).toBe(true);
    expect(checkDailyTutorQuota(free, 5).allowed).toBe(false);

    const pro = getEntitlements("STUDENT", "PRO");
    expect(checkDailyTutorQuota(pro, 99).allowed).toBe(true);
    expect(checkDailyTutorQuota(pro, 100).allowed).toBe(false);
  });

  it("resets daily quota after 24 hours", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const twentyThreeHoursAgo = new Date("2026-11-25T13:00:00Z");
    const twentyFiveHoursAgo = new Date("2026-11-25T11:00:00Z");

    expect(shouldResetDailyQuota(null, now)).toBe(true);
    expect(shouldResetDailyQuota(twentyThreeHoursAgo, now)).toBe(false);
    expect(shouldResetDailyQuota(twentyFiveHoursAgo, now)).toBe(true);
  });
});
