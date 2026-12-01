import { prisma } from "@/lib/prisma";
import {
  estimateBefore,
  isGuestEmail,
  summarizeErrors,
  type EstimateAttempt,
} from "@/lib/estimate";
import { SAT_TAXONOMY, type SatSection } from "@/lib/sat-taxonomy";

export async function getAdminAnalyticsOverview() {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    verifiedUsers,
    proUsers,
    bannedUsers,
    totalQuestions,
    publishedQuestions,
    draftQuestions,
    completedAttempts,
    totalPracticeDrills,
    recentUsers,
    recentAttempts,
    recentDrills,
    questionCoverageGroups,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { emailVerified: { not: null } } }),
    prisma.user.count({
      where: {
        OR: [
          { subscriptionTier: "PRO" },
          { proOverrideUntil: { gt: now } },
        ],
      },
    }),
    prisma.user.count({ where: { isBanned: true } }),
    prisma.question.count(),
    prisma.question.count({ where: { status: "PUBLISHED" } }),
    prisma.question.count({ where: { status: "DRAFT" } }),
    prisma.testAttempt.findMany({
      where: { status: "COMPLETED", totalScore: { not: null } },
      select: { totalScore: true },
    }),
    prisma.practiceDrillSession.count(),
    prisma.user.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true },
    }),
    prisma.testAttempt.findMany({
      where: { startedAt: { gte: thirtyDaysAgo } },
      select: { startedAt: true },
    }),
    prisma.practiceDrillSession.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true },
    }),
    prisma.question.groupBy({
      by: ["section", "domain", "skill", "difficulty", "status"],
      _count: { _all: true },
    }),
  ]);

  const scores = completedAttempts
    .map((a) => a.totalScore)
    .filter((s): s is number => typeof s === "number");
  const averageMockScore =
    scores.length > 0
      ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length)
      : null;

  // Score histogram
  const buckets = [
    { range: "400–790", min: 400, max: 790, count: 0 },
    { range: "800–990", min: 800, max: 990, count: 0 },
    { range: "1000–1190", min: 1000, max: 1190, count: 0 },
    { range: "1200–1390", min: 1200, max: 1390, count: 0 },
    { range: "1400–1600", min: 1400, max: 1600, count: 0 },
  ];
  for (const s of scores) {
    const bucket = buckets.find((b) => s >= b.min && s <= b.max);
    if (bucket) bucket.count++;
  }

  // 30-day activity series
  const dayMap = new Map<
    string,
    { date: string; signups: number; mockAttempts: number; practiceDrills: number }
  >();
  for (let i = 0; i < 30; i++) {
    const d = new Date(thirtyDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, { date: key.slice(5), signups: 0, mockAttempts: 0, practiceDrills: 0 });
  }
  for (const u of recentUsers) {
    const entry = dayMap.get(u.createdAt.toISOString().slice(0, 10));
    if (entry) entry.signups++;
  }
  for (const a of recentAttempts) {
    const entry = dayMap.get(a.startedAt.toISOString().slice(0, 10));
    if (entry) entry.mockAttempts++;
  }
  for (const d of recentDrills) {
    const entry = dayMap.get(d.createdAt.toISOString().slice(0, 10));
    if (entry) entry.practiceDrills++;
  }

  // Coverage Matrix across official DSAT taxonomy
  const matrixLookup = new Map<
    string,
    { EASY: number; MEDIUM: number; HARD: number; total: number; draftCount: number }
  >();
  for (const section of ["RW", "MATH"] as SatSection[]) {
    for (const def of SAT_TAXONOMY[section]) {
      for (const skill of def.skills) {
        matrixLookup.set(`${section}|${def.name}|${skill}`, {
          EASY: 0,
          MEDIUM: 0,
          HARD: 0,
          total: 0,
          draftCount: 0,
        });
      }
    }
  }

  for (const g of questionCoverageGroups) {
    const key = `${g.section}|${g.domain}|${g.skill}`;
    const cell = matrixLookup.get(key);
    if (!cell) continue;
    const count = g._count._all;
    if (g.status === "DRAFT") {
      cell.draftCount += count;
    } else if (g.status === "PUBLISHED") {
      cell.total += count;
      if (g.difficulty === "EASY") cell.EASY += count;
      else if (g.difficulty === "MEDIUM") cell.MEDIUM += count;
      else if (g.difficulty === "HARD") cell.HARD += count;
    }
  }

  const coverageMatrix = Array.from(matrixLookup.entries()).map(([key, counts]) => {
    const [section, domain, skill] = key.split("|");
    return { section, domain, skill, ...counts };
  });

  return {
    kpis: {
      totalUsers,
      verifiedUsers,
      proUsers,
      bannedUsers,
      totalQuestions,
      publishedQuestions,
      draftQuestions,
      totalCompletedExams: completedAttempts.length,
      totalPracticeDrills,
      averageMockScore,
    },
    dailyActivity: Array.from(dayMap.values()),
    scoreDistribution: buckets.map(({ range, count }) => ({ range, count })),
    coverageMatrix,
  };
}

export async function getQuestionCalibration(params: {
  section?: string;
  sortBy?: "hardest" | "easiest" | "most_answered";
  minAttempts?: number;
}) {
  const minAttempts = params.minAttempts ?? 1;

  const grouped = await prisma.userAnswer.groupBy({
    by: ["questionId", "isCorrect"],
    where: { isCorrect: { not: null } },
    _count: { _all: true },
    _avg: { timeSpentSeconds: true },
  });

  const statsMap = new Map<
    string,
    { attempts: number; correct: number; timeSum: number }
  >();

  for (const row of grouped) {
    const curr = statsMap.get(row.questionId) ?? {
      attempts: 0,
      correct: 0,
      timeSum: 0,
    };
    const count = row._count._all;
    curr.attempts += count;
    if (row.isCorrect) curr.correct += count;
    curr.timeSum += (row._avg.timeSpentSeconds ?? 0) * count;
    statsMap.set(row.questionId, curr);
  }

  const candidateIds = Array.from(statsMap.entries())
    .filter(([, s]) => s.attempts >= minAttempts)
    .map(([id]) => id);

  if (candidateIds.length === 0) {
    return [];
  }

  const questions = await prisma.question.findMany({
    where: {
      id: { in: candidateIds },
      ...(params.section && params.section !== "ALL"
        ? { section: params.section }
        : {}),
    },
    select: {
      id: true,
      section: true,
      domain: true,
      skill: true,
      difficulty: true,
      questionType: true,
      promptText: true,
      status: true,
    },
  });

  const items = questions.map((q) => {
    const s = statsMap.get(q.id)!;
    const accuracyPct = Math.round((s.correct / s.attempts) * 100);
    const avgTimeSec = Math.round(s.timeSum / s.attempts);
    const calibrationFlag =
      s.attempts >= 3 && q.difficulty === "EASY" && accuracyPct < 40
        ? "TOO_HARD_FOR_EASY"
        : s.attempts >= 3 && q.difficulty === "HARD" && accuracyPct > 85
        ? "TOO_EASY_FOR_HARD"
        : null;

    return {
      ...q,
      attempts: s.attempts,
      correctCount: s.correct,
      accuracyPct,
      avgTimeSec,
      calibrationFlag,
    };
  });

  const sortBy = params.sortBy ?? "hardest";
  items.sort((a, b) => {
    if (sortBy === "easiest") return b.accuracyPct - a.accuracyPct;
    if (sortBy === "most_answered") return b.attempts - a.attempts;
    return a.accuracyPct - b.accuracyPct;
  });

  return items.slice(0, 100);
}

export async function getRealVsEstimateReport() {
  const realScores = await prisma.realSatScore.findMany({
    orderBy: { testDate: "desc" },
    select: {
      userId: true,
      testDate: true,
      totalScore: true,
      user: { select: { name: true, email: true } },
    },
  });

  const eligible = realScores.filter((r) => !isGuestEmail(r.user.email));
  const userIds = Array.from(new Set(eligible.map((r) => r.userId)));

  const attempts =
    userIds.length === 0
      ? []
      : await prisma.testAttempt.findMany({
          where: {
            userId: { in: userIds },
            scoreKind: "ESTIMATE",
            status: "COMPLETED",
            totalScore: { not: null },
            completedAt: { not: null },
          },
          select: { userId: true, totalScore: true, completedAt: true },
        });

  const byUser = new Map<string, EstimateAttempt[]>();
  for (const a of attempts) {
    if (a.totalScore === null || a.completedAt === null) continue;
    const list = byUser.get(a.userId) ?? [];
    list.push({ totalScore: a.totalScore, completedAt: a.completedAt });
    byUser.set(a.userId, list);
  }

  const rows: {
    userName: string;
    testDate: Date;
    real: number;
    estimate: number;
    error: number;
  }[] = [];
  for (const r of eligible) {
    const est = estimateBefore(r.testDate, byUser.get(r.userId) ?? []);
    if (!est) continue;
    rows.push({
      userName: r.user.name || r.user.email,
      testDate: r.testDate,
      real: r.totalScore,
      estimate: est.score,
      error: est.score - r.totalScore,
    });
  }

  return {
    rows,
    summary: summarizeErrors(
      rows.map((x) => ({ real: x.real, estimate: x.estimate }))
    ),
  };
}
