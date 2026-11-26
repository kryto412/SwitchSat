export type PlanTier = "FREE" | "PRO" | "ADMIN";

export interface EntitlementLimits {
  tier: PlanTier;
  maxDiagnosticAttempts: number | null; // null = unlimited
  dailyPracticeLimit: number | null; // null = unlimited
  dailyTutorMessagesLimit: number | null; // null = unlimited
  canAccessProExams: boolean;
}

export function isProActive(
  plan: string = "FREE",
  proOverrideUntil?: Date | null,
  now: Date = new Date()
): boolean {
  if (plan.toUpperCase() === "PRO") return true;
  if (proOverrideUntil && proOverrideUntil.getTime() > now.getTime()) {
    return true;
  }
  return false;
}

export function getEntitlements(
  role: string | undefined,
  plan: string = "FREE",
  proOverrideUntil?: Date | null
): EntitlementLimits {
  if (role === "ADMIN") {
    return {
      tier: "ADMIN",
      maxDiagnosticAttempts: null,
      dailyPracticeLimit: null,
      dailyTutorMessagesLimit: null,
      canAccessProExams: true,
    };
  }

  if (isProActive(plan, proOverrideUntil)) {
    return {
      tier: "PRO",
      maxDiagnosticAttempts: null,
      dailyPracticeLimit: null,
      dailyTutorMessagesLimit: 100,
      canAccessProExams: true,
    };
  }

  return {
    tier: "FREE",
    maxDiagnosticAttempts: 2,
    dailyPracticeLimit: 15,
    dailyTutorMessagesLimit: 5,
    canAccessProExams: false,
  };
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function shouldResetDailyQuota(
  lastResetAt: Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (!lastResetAt) return true;
  return now.getTime() - lastResetAt.getTime() >= TWENTY_FOUR_HOURS_MS;
}

export function checkDailyPracticeQuota(
  entitlements: EntitlementLimits,
  usedToday: number,
  requestedCount = 1
): { allowed: boolean; remaining: number | null } {
  if (entitlements.dailyPracticeLimit === null) {
    return { allowed: true, remaining: null };
  }
  const remaining = Math.max(0, entitlements.dailyPracticeLimit - usedToday);
  return {
    allowed: usedToday + requestedCount <= entitlements.dailyPracticeLimit,
    remaining,
  };
}

export function checkDailyTutorQuota(
  entitlements: EntitlementLimits,
  usedToday: number
): { allowed: boolean; remaining: number | null } {
  if (entitlements.dailyTutorMessagesLimit === null) {
    return { allowed: true, remaining: null };
  }
  const remaining = Math.max(0, entitlements.dailyTutorMessagesLimit - usedToday);
  return {
    allowed: usedToday < entitlements.dailyTutorMessagesLimit,
    remaining,
  };
}
