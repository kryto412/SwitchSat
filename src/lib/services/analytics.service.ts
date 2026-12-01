import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { ALL_DOMAINS } from "@/lib/constants";
import { safeJsonParse } from "@/lib/utils";
import { computeEstimate, estimateBefore } from "@/lib/estimate";

export async function getStudentAnalytics(userId: string) {
  const [user, completedAttempts, allAnswers, realScoreRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, targetScore: true },
    }),
    prisma.testAttempt.findMany({
      where: { userId, status: "COMPLETED" },
      orderBy: { completedAt: "asc" },
      select: {
        id: true,
        totalScore: true,
        rwScore: true,
        mathScore: true,
        completedAt: true,
        scoreKind: true,
        exam: { select: { title: true } },
      },
    }),
    prisma.userAnswer.findMany({
      where: { userId, isCorrect: { not: null } },
      select: {
        isCorrect: true,
        question: {
          select: { section: true, domain: true, skill: true },
        },
      },
    }),
    prisma.realSatScore.findMany({
      where: { userId },
      orderBy: { testDate: "desc" },
      select: { testDate: true, totalScore: true, rwScore: true, mathScore: true },
    }),
  ]);

  const totalPracticed = allAnswers.length;
  const totalCorrect = allAnswers.filter((a) => a.isCorrect === true).length;
  const overallAccuracy =
    totalPracticed > 0 ? Math.round((totalCorrect / totalPracticed) * 100) : 0;

  const completedMocks = completedAttempts.filter((a) => a.totalScore !== null);
  const latestAttempt =
    completedMocks.length > 0
      ? completedMocks[completedMocks.length - 1]
      : null;

  const highestScore = completedMocks.reduce(
    (max, a) => Math.max(max, a.totalScore ?? 0),
    0
  );

  const estimateAttempts = completedAttempts.flatMap((a) =>
    a.scoreKind === "ESTIMATE" && a.totalScore !== null && a.completedAt
      ? [{ totalScore: a.totalScore, completedAt: a.completedAt }]
      : []
  );
  const estimate = computeEstimate(estimateAttempts);
  const realScores = realScoreRows.map((r) => ({
    testDate: r.testDate.toISOString().slice(0, 10),
    totalScore: r.totalScore,
    rwScore: r.rwScore,
    mathScore: r.mathScore,
    estimateAtTest: estimateBefore(r.testDate, estimateAttempts)?.score ?? null,
  }));

  const scoreHistory = completedMocks.map((a, index) => ({
    label:
      (a.exam?.title.replace("Official-Style ", "") ?? "Mock Exam") +
      (completedMocks.length > 1 ? ` (#${index + 1})` : ""),
    date: a.completedAt?.toISOString().slice(0, 10) ?? "",
    totalScore: a.totalScore ?? 0,
    rwScore: a.rwScore ?? 0,
    mathScore: a.mathScore ?? 0,
  }));

  const domainStats = new Map<
    string,
    { correct: number; total: number; section: string }
  >();
  for (const d of ALL_DOMAINS) {
    domainStats.set(d, { correct: 0, total: 0, section: "" });
  }

  const skillStats = new Map<
    string,
    { skill: string; domain: string; section: string; correct: number; total: number }
  >();

  for (const ans of allAnswers) {
    const { domain, skill, section } = ans.question;
    const dEntry = domainStats.get(domain) ?? { correct: 0, total: 0, section };
    dEntry.total += 1;
    dEntry.section = section;
    if (ans.isCorrect) dEntry.correct += 1;
    domainStats.set(domain, dEntry);

    const sKey = `${section}::${domain}::${skill}`;
    const sEntry = skillStats.get(sKey) ?? {
      skill,
      domain,
      section,
      correct: 0,
      total: 0,
    };
    sEntry.total += 1;
    if (ans.isCorrect) sEntry.correct += 1;
    skillStats.set(sKey, sEntry);
  }

  const domainMastery = Array.from(domainStats.entries()).map(([domain, stats]) => ({
    domain,
    section:
      stats.section ||
      (domain.includes("Algebra") ||
      domain.includes("Math") ||
      domain.includes("Problem") ||
      domain.includes("Geometry")
        ? "MATH"
        : "RW"),
    correct: stats.correct,
    total: stats.total,
    accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : null,
  }));

  const weakestSkills = Array.from(skillStats.values())
    .filter((s) => s.total >= 1)
    .map((s) => ({
      ...s,
      accuracy: Math.round((s.correct / s.total) * 100),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    .slice(0, 3);

  return {
    user,
    summary: {
      latestScore: latestAttempt?.totalScore ?? null,
      latestRwScore: latestAttempt?.rwScore ?? null,
      latestMathScore: latestAttempt?.mathScore ?? null,
      highestScore: highestScore > 0 ? highestScore : null,
      totalPracticed,
      overallAccuracy,
      completedExamsCount: completedAttempts.length,
    },
    scoreHistory,
    estimate,
    realScores,
    domainMastery,
    weakestSkills,
  };
}

export async function getMistakes(
  userId: string,
  pagination: { page: number; limit: number; skip: number }
) {
  const wrongAnswers = await prisma.userAnswer.findMany({
    where: { userId, isCorrect: false },
    orderBy: { updatedAt: "desc" },
    include: {
      question: true,
      attempt: {
        select: {
          id: true,
          exam: { select: { title: true } },
        },
      },
    },
  });

  const seen = new Set<string>();
  const deduped = [];
  for (const ans of wrongAnswers) {
    if (seen.has(ans.questionId)) continue;
    seen.add(ans.questionId);
    deduped.push({
      answerId: ans.id,
      mode: ans.mode,
      selectedAnswer: ans.selectedAnswer,
      timeSpentSeconds: ans.timeSpentSeconds,
      updatedAt: ans.updatedAt,
      examTitle: ans.attempt?.exam?.title ?? "Practice Drill",
      question: ans.question,
    });
  }

  const total = deduped.length;
  const paged = deduped.slice(
    pagination.skip,
    pagination.skip + pagination.limit
  );

  return {
    mistakes: paged,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
    },
  };
}

export async function getAttemptResults(
  attemptId: string,
  userId: string,
  userRole: string | null
) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: true,
      answers: {
        include: {
          question: {
            include: {
              module: {
                select: {
                  section: true,
                  moduleNumber: true,
                  difficultyTier: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!attempt || (attempt.userId !== userId && userRole !== "ADMIN")) {
    throw new ApiError("NOT_FOUND", "Results not found.", 404);
  }

  if (attempt.status !== "COMPLETED" && userRole !== "ADMIN") {
    throw new ApiError(
      "ATTEMPT_NOT_COMPLETE",
      "Results are available after you finish the test.",
      409
    );
  }

  const sortedAnswers = [...attempt.answers];
  if (
    (attempt.attemptType === "SINGLE_MODULE" || attempt.attemptType === "FULL_SECTION") &&
    attempt.customQuestionIdsJson
  ) {
    const m1Ids = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
    const m2Ids = safeJsonParse<string[]>(
      attempt.rwModule2QuestionIdsJson ?? attempt.mathModule2QuestionIdsJson ?? "[]",
      []
    );
    const allOrderedIds = [...m1Ids, ...m2Ids];
    const indexMap = new Map(allOrderedIds.map((id, i) => [id, i]));
    sortedAnswers.sort(
      (a, b) =>
        (indexMap.get(a.questionId) ?? 9999) - (indexMap.get(b.questionId) ?? 9999)
    );
  } else if (attempt.attemptType === "CUSTOM_MOCK") {
    // Custom mock questions have no exam module: order RW then Math, Module 1 before Module 2.
    const parse = (json: string | null) => safeJsonParse<string[]>(json ?? "[]", []);
    const rank = new Map<string, number>();
    [
      parse(attempt.rwModule1QuestionIdsJson),
      parse(attempt.rwModule2QuestionIdsJson),
      parse(attempt.mathModule1QuestionIdsJson),
      parse(attempt.mathModule2QuestionIdsJson),
    ]
      .flat()
      .forEach((id, i) => rank.set(id, i));
    sortedAnswers.sort(
      (a, b) => (rank.get(a.questionId) ?? 9999) - (rank.get(b.questionId) ?? 9999)
    );
  } else {
    sortedAnswers.sort((a, b) => {
      const secOrder = (s: string) => (s === "RW" ? 0 : 1);
      const secDiff = secOrder(a.question.section) - secOrder(b.question.section);
      if (secDiff !== 0) return secDiff;

      const modDiff =
        (a.question.module?.moduleNumber ?? 1) -
        (b.question.module?.moduleNumber ?? 1);
      if (modDiff !== 0) return modDiff;

      return (a.question.orderInModule ?? 9999) - (b.question.orderInModule ?? 9999);
    });
  }

  return {
    ...attempt,
    answers: sortedAnswers,
  };
}
