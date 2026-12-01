import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import {
  MATH_TIME_LIMIT_SECONDS,
  RW_TIME_LIMIT_SECONDS,
} from "@/lib/constants";
import {
  getDomainsForSection,
  getSkillsForDomains,
  type SatSection,
} from "@/lib/sat-taxonomy";
import { gradeQuestionAnswer } from "@/lib/scoring";
import {
  ACTIVE_QUESTION_SELECT,
  serializeActiveQuestion,
} from "@/lib/serializers";
import { safeJsonParse } from "@/lib/utils";
import { unreservedWhere } from "@/lib/question-pool";

export async function getPracticeCounts(params: {
  userId: string;
  section: SatSection;
  domains: string[];
  skills: string[];
  filterMode: "unseen" | "all" | "mistakes";
}) {
  const { userId, section, domains, skills, filterMode } = params;

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true, isCorrect: true },
  });

  const seenIds = Array.from(new Set(userAnswers.map((a) => a.questionId)));
  const mistakeIds = Array.from(
    new Set(userAnswers.filter((a) => a.isCorrect === false).map((a) => a.questionId))
  );

  const baseWhere: Record<string, unknown> = { section };
  if (filterMode === "unseen" && seenIds.length > 0) {
    baseWhere.id = { notIn: seenIds };
  } else if (filterMode === "mistakes") {
    baseWhere.id = { in: mistakeIds };
  }

  const activeDomains =
    domains.length > 0 ? domains : getDomainsForSection(section);

  const diffWhere: Record<string, unknown> = {
    ...baseWhere,
    domain: { in: activeDomains },
  };
  if (skills.length > 0) {
    diffWhere.skill = { in: skills };
  }

  const [domainGroups, skillGroups, diffGroups] = await Promise.all([
    prisma.question.groupBy({
      by: ["domain"],
      where: unreservedWhere(baseWhere),
      _count: { _all: true },
    }),
    prisma.question.groupBy({
      by: ["skill"],
      where: unreservedWhere({ ...baseWhere, domain: { in: activeDomains } }),
      _count: { _all: true },
    }),
    prisma.question.groupBy({
      by: ["difficulty"],
      where: unreservedWhere(diffWhere),
      _count: { _all: true },
    }),
  ]);

  const domainCounts: Record<string, number> = {};
  for (const d of getDomainsForSection(section)) domainCounts[d] = 0;
  for (const g of domainGroups) domainCounts[g.domain] = g._count._all;

  const skillCounts: Record<string, number> = {};
  for (const sk of getSkillsForDomains(section, activeDomains)) skillCounts[sk] = 0;
  for (const g of skillGroups) {
    skillCounts[g.skill] = (skillCounts[g.skill] ?? 0) + g._count._all;
  }

  const difficultyCounts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const g of diffGroups) {
    if (
      g.difficulty === "EASY" ||
      g.difficulty === "MEDIUM" ||
      g.difficulty === "HARD"
    ) {
      difficultyCounts[g.difficulty] = g._count._all;
    }
  }

  const totalMatching =
    difficultyCounts.EASY + difficultyCounts.MEDIUM + difficultyCounts.HARD;

  return {
    section,
    domainCounts,
    skillCounts,
    difficultyCounts,
    totalMatching,
  };
}

export async function startPracticeDrill(
  userId: string,
  input: {
    section: "RW" | "MATH";
    domains: string[];
    skills: string[];
    difficulties: Array<"EASY" | "MEDIUM" | "HARD">;
    count: number;
    isTimed: boolean;
    filterMode: "unseen" | "all" | "mistakes";
  }
) {
  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true, isCorrect: true },
  });
  const seenIds = new Set(userAnswers.map((a) => a.questionId));
  const mistakeIds = Array.from(
    new Set(userAnswers.filter((a) => a.isCorrect === false).map((a) => a.questionId))
  );

  const where: Record<string, unknown> = {
    section: input.section,
    difficulty: { in: input.difficulties },
  };
  if (input.domains.length > 0) where.domain = { in: input.domains };
  if (input.skills.length > 0) where.skill = { in: input.skills };
  if (input.filterMode === "mistakes") where.id = { in: mistakeIds };

  const candidates = await prisma.question.findMany({
    where: unreservedWhere(where),
    select: { id: true },
  });

  if (candidates.length === 0) {
    throw new ApiError(
      "NO_MATCHING_QUESTIONS",
      "No questions match your selected filters.",
      404
    );
  }

  const unseen = candidates
    .filter((c) => !seenIds.has(c.id))
    .sort(() => Math.random() - 0.5);
  const seen = candidates
    .filter((c) => seenIds.has(c.id))
    .sort(() => Math.random() - 0.5);

  const selected =
    input.filterMode === "unseen"
      ? unseen.slice(0, input.count)
      : [...unseen, ...seen].slice(0, input.count);

  const finalSelected = selected.length > 0 ? selected : seen.slice(0, input.count);
  const actualCount = finalSelected.length;
  const minutes =
    input.section === "RW"
      ? Math.ceil(actualCount * 1.25)
      : Math.ceil(actualCount * 1.6);

  const drillSession = await prisma.practiceDrillSession.create({
    data: {
      userId,
      section: input.section,
      questionIdsJson: JSON.stringify(finalSelected.map((q) => q.id)),
      isTimed: input.isTimed,
      timeLimitSeconds: input.isTimed ? minutes * 60 : null,
      currentIndex: 0,
      status: "IN_PROGRESS",
    },
  });

  return drillSession;
}

const TIER_WEIGHTS: Record<
  "BASE" | "EASY" | "HARD",
  { EASY: number; MEDIUM: number; HARD: number }
> = {
  BASE: { EASY: 0.3, MEDIUM: 0.4, HARD: 0.3 },
  EASY: { EASY: 0.55, MEDIUM: 0.35, HARD: 0.1 },
  HARD: { EASY: 0.1, MEDIUM: 0.35, HARD: 0.55 },
};

export async function startModulePractice(
  userId: string,
  input: {
    format: "FULL_SECTION" | "SINGLE_MODULE";
    section: "RW" | "MATH";
    difficulty?: "BASE" | "EASY" | "HARD";
    examMode: "STRICT" | "FLEXIBLE";
  }
) {
  if (input.format === "FULL_SECTION") {
    return startFullSectionAdaptive(userId, {
      section: input.section,
      examMode: input.examMode,
    });
  }

  return startSingleModule(userId, {
    section: input.section,
    tier: input.difficulty ?? "BASE",
    examMode: input.examMode,
  });
}

export async function startFullSectionAdaptive(
  userId: string,
  input: {
    section: "RW" | "MATH";
    examMode: "STRICT" | "FLEXIBLE";
  }
) {
  const targetCount = input.section === "RW" ? 27 : 22;

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true },
  });
  const seenIds = new Set(userAnswers.map((a) => a.questionId));

  const allSectionQuestions = await prisma.question.findMany({
    where: unreservedWhere({ section: input.section }),
    select: { id: true, difficulty: true },
  });

  if (allSectionQuestions.length === 0) {
    throw new ApiError(
      "NO_QUESTIONS",
      "No questions available for this section.",
      404
    );
  }

  // Realistic baseline Module 1 distribution (~30% Easy, ~40% Medium, ~30% Hard)
  const pickBucket = (diff: "EASY" | "MEDIUM" | "HARD", needed: number) => {
    const pool = allSectionQuestions.filter((q) => q.difficulty === diff);
    const unseen = pool
      .filter((q) => !seenIds.has(q.id))
      .sort(() => Math.random() - 0.5);
    const seen = pool
      .filter((q) => seenIds.has(q.id))
      .sort(() => Math.random() - 0.5);
    return [...unseen, ...seen].slice(0, needed);
  };

  const weights = TIER_WEIGHTS.BASE;
  const easyNeed = Math.round(targetCount * weights.EASY);
  const medNeed = Math.round(targetCount * weights.MEDIUM);
  const hardNeed = Math.max(0, targetCount - easyNeed - medNeed);

  const chosen = [
    ...pickBucket("EASY", easyNeed),
    ...pickBucket("MEDIUM", medNeed),
    ...pickBucket("HARD", hardNeed),
  ];

  const chosenIds = new Set(chosen.map((c) => c.id));
  if (chosen.length < targetCount) {
    const remaining = allSectionQuestions
      .filter((q) => !chosenIds.has(q.id))
      .sort((a, b) => Number(seenIds.has(a.id)) - Number(seenIds.has(b.id)));
    for (const q of remaining) {
      if (chosen.length >= targetCount) break;
      chosen.push(q);
      chosenIds.add(q.id);
    }
  }

  const orderedIds = chosen.sort(() => Math.random() - 0.5).map((q) => q.id);
  const stage = input.section === "RW" ? "RW_M1" : "MATH_M1";
  const timeLimit =
    input.section === "RW" ? RW_TIME_LIMIT_SECONDS : MATH_TIME_LIMIT_SECONDS;

  const attempt = await prisma.testAttempt.create({
    data: {
      userId,
      examId: null,
      attemptType: "FULL_SECTION",
      singleModuleSection: input.section,
      singleModuleTier: null,
      customQuestionIdsJson: JSON.stringify(orderedIds),
      status: "IN_PROGRESS",
      currentStage: stage,
      examMode: input.examMode,
      module2Mode: "ADAPTIVE",
      stageStartedAt: new Date(),
      stageTimeRemainingSec: timeLimit,
    },
  });

  return attempt;
}

export async function startSingleModule(
  userId: string,
  input: {
    section: "RW" | "MATH";
    tier: "BASE" | "EASY" | "HARD";
    examMode: "STRICT" | "FLEXIBLE";
  }
) {
  const targetCount = input.section === "RW" ? 27 : 22;

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true },
  });
  const seenIds = new Set(userAnswers.map((a) => a.questionId));

  const allSectionQuestions = await prisma.question.findMany({
    where: unreservedWhere({ section: input.section }),
    select: { id: true, difficulty: true },
  });

  if (allSectionQuestions.length === 0) {
    throw new ApiError(
      "NO_QUESTIONS",
      "No questions available for this section.",
      404
    );
  }

  const pickBucket = (diff: "EASY" | "MEDIUM" | "HARD", needed: number) => {
    const pool = allSectionQuestions.filter((q) => q.difficulty === diff);
    const unseen = pool
      .filter((q) => !seenIds.has(q.id))
      .sort(() => Math.random() - 0.5);
    const seen = pool
      .filter((q) => seenIds.has(q.id))
      .sort(() => Math.random() - 0.5);
    return [...unseen, ...seen].slice(0, needed);
  };

  const weights = TIER_WEIGHTS[input.tier];
  const easyNeed = Math.round(targetCount * weights.EASY);
  const medNeed = Math.round(targetCount * weights.MEDIUM);
  const hardNeed = Math.max(0, targetCount - easyNeed - medNeed);

  const chosen = [
    ...pickBucket("EASY", easyNeed),
    ...pickBucket("MEDIUM", medNeed),
    ...pickBucket("HARD", hardNeed),
  ];

  const chosenIds = new Set(chosen.map((c) => c.id));
  if (chosen.length < targetCount) {
    const remaining = allSectionQuestions
      .filter((q) => !chosenIds.has(q.id))
      .sort((a, b) => Number(seenIds.has(a.id)) - Number(seenIds.has(b.id)));
    for (const q of remaining) {
      if (chosen.length >= targetCount) break;
      chosen.push(q);
      chosenIds.add(q.id);
    }
  }

  const orderedIds = chosen.sort(() => Math.random() - 0.5).map((q) => q.id);
  const stage = input.section === "RW" ? "RW_M1" : "MATH_M1";
  const timeLimit =
    input.section === "RW" ? RW_TIME_LIMIT_SECONDS : MATH_TIME_LIMIT_SECONDS;

  const attempt = await prisma.testAttempt.create({
    data: {
      userId,
      examId: null,
      attemptType: "SINGLE_MODULE",
      singleModuleSection: input.section,
      singleModuleTier: input.tier,
      customQuestionIdsJson: JSON.stringify(orderedIds),
      status: "IN_PROGRESS",
      currentStage: stage,
      examMode: input.examMode,
      stageStartedAt: new Date(),
      stageTimeRemainingSec: timeLimit,
    },
  });

  return attempt;
}

export async function getDrillSessionState(
  sessionId: string,
  userId: string,
  userName: string | null
) {
  const drill = await prisma.practiceDrillSession.findUnique({
    where: { id: sessionId },
  });
  if (!drill || drill.userId !== userId) {
    throw new ApiError("NOT_FOUND", "Session not found.", 404);
  }

  const ids = safeJsonParse<string[]>(drill.questionIdsJson, []);
  const rawQuestions = await prisma.question.findMany({
    where: { id: { in: ids } },
    select: ACTIVE_QUESTION_SELECT,
  });

  const byId = new Map(rawQuestions.map((q) => [q.id, q]));
  const orderedQuestions = ids
    .map((id) => byId.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map(serializeActiveQuestion);

  const savedAnswers = await prisma.userAnswer.findMany({
    where: { drillSessionId: drill.id, userId },
  });

  return {
    session: drill,
    userName: userName ?? "Student",
    questions: orderedQuestions,
    savedAnswers,
  };
}

export async function saveDrillAnswer(
  sessionId: string,
  userId: string,
  payload: {
    questionId: string;
    selectedAnswer?: string | null;
    eliminatedOptionsJson?: string;
    highlightsJson?: string;
    isFlagged?: boolean;
    timeSpentSeconds?: number;
  }
) {
  const drill = await prisma.practiceDrillSession.findUnique({
    where: { id: sessionId },
    select: { id: true, userId: true, status: true },
  });
  if (!drill || drill.userId !== userId) {
    throw new ApiError("NOT_FOUND", "Session not found.", 404);
  }
  if (drill.status === "COMPLETED") {
    throw new ApiError("CONFLICT", "Session already completed.", 409);
  }

  const updateData: Record<string, unknown> = {};
  if (payload.selectedAnswer !== undefined)
    updateData.selectedAnswer = payload.selectedAnswer;
  if (payload.eliminatedOptionsJson !== undefined)
    updateData.eliminatedOptionsJson = payload.eliminatedOptionsJson;
  if (payload.highlightsJson !== undefined)
    updateData.highlightsJson = payload.highlightsJson;
  if (payload.isFlagged !== undefined) updateData.isFlagged = payload.isFlagged;
  if (payload.timeSpentSeconds !== undefined)
    updateData.timeSpentSeconds = payload.timeSpentSeconds;

  await prisma.userAnswer.upsert({
    where: {
      drillSessionId_questionId: {
        drillSessionId: sessionId,
        questionId: payload.questionId,
      },
    },
    update: updateData,
    create: {
      attemptId: null,
      drillSessionId: sessionId,
      userId,
      questionId: payload.questionId,
      mode: "PRACTICE",
      selectedAnswer: payload.selectedAnswer ?? null,
      eliminatedOptionsJson: payload.eliminatedOptionsJson ?? "[]",
      highlightsJson: payload.highlightsJson ?? "[]",
      isFlagged: payload.isFlagged ?? false,
      timeSpentSeconds: payload.timeSpentSeconds ?? 0,
    },
  });

  return { ok: true };
}

export async function submitDrillSession(sessionId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const drill = await tx.practiceDrillSession.findUnique({
      where: { id: sessionId },
    });
    if (!drill || drill.userId !== userId) {
      throw new ApiError("NOT_FOUND", "Session not found.", 404);
    }

    if (drill.status === "COMPLETED") {
      return { ok: true, session: drill, alreadyCompleted: true };
    }

    const questionIds = safeJsonParse<string[]>(drill.questionIdsJson, []);
    const questions = await tx.question.findMany({
      where: { id: { in: questionIds } },
    });

    const existingAnswers = await tx.userAnswer.findMany({
      where: { drillSessionId: sessionId, userId },
    });
    const answerByQ = new Map(existingAnswers.map((a) => [a.questionId, a]));

    for (const q of questions) {
      const ans = answerByQ.get(q.id);
      const isCorrect = gradeQuestionAnswer(
        q.questionType,
        ans?.selectedAnswer,
        q.correctAnswer
      );

      await tx.userAnswer.upsert({
        where: {
          drillSessionId_questionId: {
            drillSessionId: sessionId,
            questionId: q.id,
          },
        },
        update: { isCorrect },
        create: {
          attemptId: null,
          drillSessionId: sessionId,
          userId,
          questionId: q.id,
          mode: "PRACTICE",
          selectedAnswer: null,
          isCorrect,
        },
      });
    }

    const lock = await tx.practiceDrillSession.updateMany({
      where: { id: sessionId, status: "IN_PROGRESS" },
      data: { status: "COMPLETED", completedAt: new Date() },
    });

    const updated = await tx.practiceDrillSession.findUnique({
      where: { id: sessionId },
    });

    return {
      ok: true,
      session: updated,
      alreadyCompleted: lock.count === 0,
    };
  });
}

export async function getDrillReview(sessionId: string, userId: string) {
  const drill = await prisma.practiceDrillSession.findUnique({
    where: { id: sessionId },
  });
  if (!drill || drill.userId !== userId) {
    throw new ApiError("NOT_FOUND", "Session not found.", 404);
  }

  const ids = safeJsonParse<string[]>(drill.questionIdsJson, []);
  const [rawQuestions, answers] = await Promise.all([
    prisma.question.findMany({ where: { id: { in: ids } } }),
    prisma.userAnswer.findMany({
      where: { drillSessionId: sessionId, userId },
    }),
  ]);

  const byId = new Map(rawQuestions.map((q) => [q.id, q]));
  const answerByQ = new Map(answers.map((a) => [a.questionId, a]));

  const items = ids
    .map((id, idx) => {
      const q = byId.get(id);
      if (!q) return null;
      const ans = answerByQ.get(id);
      return {
        index: idx + 1,
        question: q,
        selectedAnswer: ans?.selectedAnswer ?? null,
        isCorrect: ans?.isCorrect ?? false,
        isFlagged: ans?.isFlagged ?? false,
        highlightsJson: ans?.highlightsJson ?? "[]",
        timeSpentSeconds: ans?.timeSpentSeconds ?? 0,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return { session: drill, items };
}
