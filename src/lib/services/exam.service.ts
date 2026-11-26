import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import {
  BREAK_TIME_LIMIT_SECONDS,
  MATH_TIME_LIMIT_SECONDS,
  RW_TIME_LIMIT_SECONDS,
  type AttemptStage,
} from "@/lib/constants";
import {
  calculateSectionScaledScore,
  calculateTotalScore,
  determineModule2Tier,
  gradeQuestionAnswer,
} from "@/lib/scoring";
import {
  ACTIVE_QUESTION_SELECT,
  serializeActiveQuestion,
} from "@/lib/serializers";
import { safeJsonParse } from "@/lib/utils";

const EXPIRATION_GRACE_MS = 15_000;

function getModuleFilterForStage(
  stage: AttemptStage,
  rwTier: string | null,
  mathTier: string | null
) {
  switch (stage) {
    case "RW_M1":
      return { section: "RW", moduleNumber: 1, difficultyTier: "BASE" };
    case "RW_M2":
      return {
        section: "RW",
        moduleNumber: 2,
        difficultyTier: rwTier === "HARD" ? "HARD" : "EASY",
      };
    case "MATH_M1":
      return { section: "MATH", moduleNumber: 1, difficultyTier: "BASE" };
    case "MATH_M2":
      return {
        section: "MATH",
        moduleNumber: 2,
        difficultyTier: mathTier === "HARD" ? "HARD" : "EASY",
      };
    default:
      return null;
  }
}

export async function createOrResumeAttempt(
  userId: string,
  userRole: string | null,
  examId: string,
  forceNew = false
) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { modules: true },
  });

  if (!exam || (!exam.isPublished && userRole !== "ADMIN")) {
    throw new ApiError("NOT_FOUND", "Exam not found.", 404);
  }

  if (!forceNew) {
    const existing = await prisma.testAttempt.findFirst({
      where: {
        userId,
        examId,
        status: { in: ["IN_PROGRESS", "BREAK"] },
      },
      orderBy: { startedAt: "desc" },
    });
    if (existing) return { attempt: existing, created: false };
  }

  const rwM1 = exam.modules.find(
    (m) => m.section === "RW" && m.moduleNumber === 1 && m.difficultyTier === "BASE"
  );

  const attempt = await prisma.testAttempt.create({
    data: {
      userId,
      examId,
      status: "IN_PROGRESS",
      currentStage: "RW_M1",
      stageStartedAt: new Date(),
      stageTimeRemainingSec: rwM1?.timeLimitSeconds ?? RW_TIME_LIMIT_SECONDS,
    },
  });

  return { attempt, created: true };
}

export async function saveAttemptAnswer(
  attemptId: string,
  userId: string,
  payload: {
    questionId: string;
    selectedAnswer?: string | null;
    eliminatedOptionsJson?: string;
    highlightsJson?: string;
    isFlagged?: boolean;
    timeSpentSeconds?: number;
    stageTimeRemainingSec?: number;
  }
) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, userId: true, status: true },
  });

  if (!attempt || attempt.userId !== userId) {
    throw new ApiError("NOT_FOUND", "Attempt not found.", 404);
  }
  if (attempt.status === "COMPLETED") {
    throw new ApiError("CONFLICT", "Attempt already completed.", 409);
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

  const saved = await prisma.userAnswer.upsert({
    where: {
      attemptId_questionId: {
        attemptId,
        questionId: payload.questionId,
      },
    },
    update: updateData,
    create: {
      attemptId,
      userId,
      questionId: payload.questionId,
      mode: "MOCK",
      selectedAnswer: payload.selectedAnswer ?? null,
      eliminatedOptionsJson: payload.eliminatedOptionsJson ?? "[]",
      highlightsJson: payload.highlightsJson ?? "[]",
      isFlagged: payload.isFlagged ?? false,
      timeSpentSeconds: payload.timeSpentSeconds ?? 0,
    },
  });

  if (payload.stageTimeRemainingSec !== undefined) {
    await prisma.testAttempt.update({
      where: { id: attemptId },
      data: {
        stageTimeRemainingSec: payload.stageTimeRemainingSec,
        stageStartedAt: new Date(),
      },
    });
  }

  return saved;
}

/**
 * Checks whether the current stage or break has exceeded its server-side timer
 * (+15s grace). If expired, automatically grades/advances the attempt cleanly.
 */
export async function reconcileAttemptTimer(attemptId: string, userId: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      userId: true,
      status: true,
      currentStage: true,
      stageStartedAt: true,
      stageTimeRemainingSec: true,
    },
  });

  if (!attempt || attempt.userId !== userId || attempt.status === "COMPLETED") {
    return;
  }

  const elapsedMs = Date.now() - attempt.stageStartedAt.getTime();
  const allowedMs = attempt.stageTimeRemainingSec * 1000 + EXPIRATION_GRACE_MS;

  if (elapsedMs > allowedMs) {
    if (attempt.currentStage === "BREAK") {
      await resumeFromBreak(attemptId, userId);
    } else if (attempt.currentStage !== "DONE") {
      await submitAttemptStage(
        attemptId,
        userId,
        attempt.currentStage as AttemptStage
      );
    }
  }
}

export async function resumeFromBreak(attemptId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.testAttempt.findUnique({
      where: { id: attemptId },
      include: { exam: { include: { modules: true } } },
    });

    if (!attempt || attempt.userId !== userId) {
      throw new ApiError("NOT_FOUND", "Attempt not found.", 404);
    }
    if (attempt.currentStage !== "BREAK") {
      return attempt;
    }

    const mathM1 = attempt.exam?.modules.find(
      (m) =>
        m.section === "MATH" &&
        m.moduleNumber === 1 &&
        m.difficultyTier === "BASE"
    );

    const locked = await tx.testAttempt.updateMany({
      where: { id: attempt.id, currentStage: "BREAK" },
      data: {
        status: "IN_PROGRESS",
        currentStage: "MATH_M1",
        stageStartedAt: new Date(),
        stageTimeRemainingSec:
          mathM1?.timeLimitSeconds ?? MATH_TIME_LIMIT_SECONDS,
      },
    });

    if (locked.count === 0) {
      return tx.testAttempt.findUnique({ where: { id: attempt.id } });
    }

    return tx.testAttempt.findUnique({ where: { id: attempt.id } });
  });
}

export async function submitAttemptStage(
  attemptId: string,
  userId: string,
  expectedStage?: AttemptStage
) {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          include: {
            modules: { include: { questions: true } },
          },
        },
        answers: true,
      },
    });

    if (!attempt || attempt.userId !== userId) {
      throw new ApiError("NOT_FOUND", "Attempt not found.", 404);
    }

    if (
      attempt.status === "COMPLETED" ||
      (expectedStage && attempt.currentStage !== expectedStage)
    ) {
      return { attempt, alreadyTransitioned: true };
    }

    const answerByQuestionId = new Map(
      attempt.answers.map((a) => [a.questionId, a])
    );

    const gradeQuestionsInTx = async (
      questions: Array<{ id: string; questionType: string; correctAnswer: string }>
    ) => {
      let correctCount = 0;
      for (const q of questions) {
        const ans = answerByQuestionId.get(q.id);
        const isCorrect = gradeQuestionAnswer(
          q.questionType,
          ans?.selectedAnswer,
          q.correctAnswer
        );
        if (isCorrect) correctCount++;

        await tx.userAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: q.id,
            },
          },
          update: { isCorrect },
          create: {
            attemptId: attempt.id,
            userId,
            questionId: q.id,
            mode: "MOCK",
            selectedAnswer: null,
            isCorrect,
          },
        });
      }
      return correctCount;
    };

    // SINGLE_MODULE atomic completion
    if (attempt.attemptType === "SINGLE_MODULE" && attempt.customQuestionIdsJson) {
      const customIds = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
      const questions = await tx.question.findMany({
        where: { id: { in: customIds } },
      });
      const correctCount = await gradeQuestionsInTx(questions);
      const effectiveTier =
        attempt.singleModuleTier === "HARD"
          ? "HARD"
          : attempt.singleModuleTier === "EASY"
          ? "EASY"
          : determineModule2Tier(correctCount, questions.length);

      const refreshedAnswers = await tx.userAnswer.findMany({
        where: { attemptId: attempt.id },
      });
      const sectionScore = calculateSectionScaledScore(
        questions,
        refreshedAnswers,
        effectiveTier
      );

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: attempt.currentStage },
        data: {
          status: "COMPLETED",
          currentStage: "DONE",
          stageTimeRemainingSec: 0,
          rwScore: attempt.singleModuleSection === "RW" ? sectionScore : null,
          mathScore: attempt.singleModuleSection === "MATH" ? sectionScore : null,
          totalScore: null,
          completedAt: new Date(),
        },
      });

      if (lock.count === 0) {
        const latest = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
        return { attempt: latest, alreadyTransitioned: true };
      }

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, alreadyTransitioned: false };
    }

    const findModule = (section: string, moduleNumber: number, tier: string) =>
      attempt.exam?.modules.find(
        (m) =>
          m.section === section &&
          m.moduleNumber === moduleNumber &&
          m.difficultyTier === tier
      );

    if (attempt.currentStage === "RW_M1") {
      const rwM1 = findModule("RW", 1, "BASE");
      const questions = rwM1?.questions ?? [];
      const correctCount = await gradeQuestionsInTx(questions);
      const tier = determineModule2Tier(correctCount, questions.length);
      const nextMod = findModule("RW", 2, tier);

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "RW_M1" },
        data: {
          currentStage: "RW_M2",
          rwModule2Tier: tier,
          stageStartedAt: new Date(),
          stageTimeRemainingSec:
            nextMod?.timeLimitSeconds ?? RW_TIME_LIMIT_SECONDS,
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, routedTier: tier, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "RW_M2") {
      const tier = attempt.rwModule2Tier === "HARD" ? "HARD" : "EASY";
      const rwM2 = findModule("RW", 2, tier);
      await gradeQuestionsInTx(rwM2?.questions ?? []);

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "RW_M2" },
        data: {
          status: "BREAK",
          currentStage: "BREAK",
          stageStartedAt: new Date(),
          stageTimeRemainingSec: BREAK_TIME_LIMIT_SECONDS,
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "BREAK") {
      const mathM1 = findModule("MATH", 1, "BASE");
      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "BREAK" },
        data: {
          status: "IN_PROGRESS",
          currentStage: "MATH_M1",
          stageStartedAt: new Date(),
          stageTimeRemainingSec:
            mathM1?.timeLimitSeconds ?? MATH_TIME_LIMIT_SECONDS,
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "MATH_M1") {
      const mathM1 = findModule("MATH", 1, "BASE");
      const questions = mathM1?.questions ?? [];
      const correctCount = await gradeQuestionsInTx(questions);
      const tier = determineModule2Tier(correctCount, questions.length);
      const nextMod = findModule("MATH", 2, tier);

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "MATH_M1" },
        data: {
          currentStage: "MATH_M2",
          mathModule2Tier: tier,
          stageStartedAt: new Date(),
          stageTimeRemainingSec:
            nextMod?.timeLimitSeconds ?? MATH_TIME_LIMIT_SECONDS,
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, routedTier: tier, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "MATH_M2") {
      const mathTier = attempt.mathModule2Tier === "HARD" ? "HARD" : "EASY";
      const mathM2 = findModule("MATH", 2, mathTier);
      await gradeQuestionsInTx(mathM2?.questions ?? []);

      const rwTier = attempt.rwModule2Tier === "HARD" ? "HARD" : "EASY";
      const rwM1 = findModule("RW", 1, "BASE");
      const rwM2 = findModule("RW", 2, rwTier);
      const mathM1 = findModule("MATH", 1, "BASE");

      const allRwQuestions = [...(rwM1?.questions ?? []), ...(rwM2?.questions ?? [])];
      const allMathQuestions = [
        ...(mathM1?.questions ?? []),
        ...(mathM2?.questions ?? []),
      ];

      const refreshedAnswers = await tx.userAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const rwScore = calculateSectionScaledScore(
        allRwQuestions,
        refreshedAnswers,
        rwTier
      );
      const mathScore = calculateSectionScaledScore(
        allMathQuestions,
        refreshedAnswers,
        mathTier
      );
      const totalScore = calculateTotalScore(rwScore, mathScore);

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "MATH_M2" },
        data: {
          status: "COMPLETED",
          currentStage: "DONE",
          stageTimeRemainingSec: 0,
          rwScore,
          mathScore,
          totalScore,
          completedAt: new Date(),
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, alreadyTransitioned: lock.count === 0 };
    }

    return { attempt, alreadyTransitioned: true };
  });
}

export async function getAttemptState(
  attemptId: string,
  userId: string,
  userRole: string | null
) {
  await reconcileAttemptTimer(attemptId, userId);

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: true,
      user: { select: { name: true, email: true } },
    },
  });

  if (!attempt || (attempt.userId !== userId && userRole !== "ADMIN")) {
    throw new ApiError("NOT_FOUND", "Attempt not found.", 404);
  }

  const filter = getModuleFilterForStage(
    attempt.currentStage as AttemptStage,
    attempt.rwModule2Tier,
    attempt.mathModule2Tier
  );

  let activeModule = null;
  let questions: ReturnType<typeof serializeActiveQuestion>[] = [];

  if (attempt.attemptType === "SINGLE_MODULE" && attempt.customQuestionIdsJson) {
    const customIds = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
    const rawQs = await prisma.question.findMany({
      where: { id: { in: customIds } },
      select: ACTIVE_QUESTION_SELECT,
    });
    const byId = new Map(rawQs.map((q) => [q.id, q]));
    questions = customIds
      .map((id, idx) => {
        const q = byId.get(id);
        return q
          ? serializeActiveQuestion({ ...q, orderInModule: idx + 1 })
          : null;
      })
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
  } else if (filter && attempt.examId) {
    const mod = await prisma.module.findFirst({
      where: { examId: attempt.examId, ...filter },
      include: {
        questions: {
          where: { status: "PUBLISHED" },
          orderBy: { orderInModule: "asc" },
          select: ACTIVE_QUESTION_SELECT,
        },
      },
    });
    if (mod) {
      activeModule = {
        id: mod.id,
        section: mod.section,
        moduleNumber: mod.moduleNumber,
        difficultyTier: mod.difficultyTier,
        timeLimitSeconds: mod.timeLimitSeconds,
      };
      questions = mod.questions.map(serializeActiveQuestion);
    }
  }

  const savedAnswers = await prisma.userAnswer.findMany({
    where: {
      attemptId: attempt.id,
      questionId: { in: questions.map((q) => q.id) },
    },
  });

  const normalizedAttempt = {
    ...attempt,
    exam: attempt.exam ?? {
      id: "single-module",
      title: `Single Module Test: ${
        attempt.singleModuleSection === "MATH" ? "Math" : "Reading & Writing"
      } (${attempt.singleModuleTier ?? "BASE"})`,
    },
  };

  return {
    attempt: normalizedAttempt,
    activeModule,
    questions,
    savedAnswers,
  };
}
