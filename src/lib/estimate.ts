import { z } from "zod";

export interface EstimateAttempt {
  totalScore: number;
  completedAt: Date;
}

export interface Estimate {
  score: number;
  low: number;
  high: number;
  count: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ESTIMATE_WINDOW_DAYS = 60;

/** Mean of the last 3 attempts (by completedAt), rounded to the nearest 10. */
export function computeEstimate(attempts: EstimateAttempt[]): Estimate | null {
  if (attempts.length === 0) return null;
  const last = [...attempts]
    .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime())
    .slice(-3);
  const scores = last.map((a) => a.totalScore);
  const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  return {
    score: Math.round(mean / 10) * 10,
    low: Math.min(...scores),
    high: Math.max(...scores),
    count: scores.length,
  };
}

/** Estimate using only attempts completed within 60 days up to and including testDate. */
export function estimateBefore(
  testDate: Date,
  attempts: EstimateAttempt[]
): Estimate | null {
  const end = testDate.getTime();
  const start = end - ESTIMATE_WINDOW_DAYS * DAY_MS;
  return computeEstimate(
    attempts.filter((a) => {
      const t = a.completedAt.getTime();
      return t >= start && t <= end;
    })
  );
}

export function isGuestEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith("@guest.switchprep.local");
}

const sectionScore = z
  .number()
  .int()
  .min(200)
  .max(800)
  .refine((n) => n % 10 === 0, "Score must be a multiple of 10.");

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export const realScoreSchema = z
  .object({
    testDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")
      .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Invalid date.")
      .refine((s) => s <= todayUtc(), "Test date cannot be in the future."),
    rwScore: sectionScore,
    mathScore: sectionScore,
    totalScore: z
      .number()
      .int()
      .min(400)
      .max(1600)
      .refine((n) => n % 10 === 0, "Score must be a multiple of 10."),
  })
  .refine((v) => v.totalScore === v.rwScore + v.mathScore, {
    message: "Total must equal Reading & Writing + Math.",
    path: ["totalScore"],
  });

export type RealScoreInput = z.infer<typeof realScoreSchema>;
