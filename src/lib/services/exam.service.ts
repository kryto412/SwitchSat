import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { customLevelLabel } from "@/lib/mock-ui";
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
  evaluateModule1Performance,
  gradeQuestionAnswer,
  type Module2RoutingMode,
} from "@/lib/scoring";
import {
  ACTIVE_QUESTION_SELECT,
  serializeActiveQuestion,
} from "@/lib/serializers";
import { safeJsonParse } from "@/lib/utils";
import { decideScoreKind } from "@/lib/score-kind";
import { SCORE_CURVE_VERSION } from "@/lib/score-curves";
import { unreservedWhere } from "@/lib/question-pool";
import {
  customMixFor,
  customModuleSeconds,
  customModuleSize,
  isCustomLevel,
  parseCustomOptions,
  pickByMix,
  sectionDomains,
} from "@/lib/custom-mock";

type CustomMockFields = {
  attemptType: string;
  customDifficulty?: string | null;
  rwModule1QuestionIdsJson?: string | null;
  mathModule1QuestionIdsJson?: string | null;
};

/** CUSTOM_MOCK Module 1 ids for a section, or null (use the exam module). */
function getModule1QuestionIds(
  attempt: CustomMockFields,
  section: "RW" | "MATH"
): string[] | null {
  if (attempt.attemptType !== "CUSTOM_MOCK") return null;
  return safeJsonParse<string[]>(
    (section === "RW"
      ? attempt.rwModule1QuestionIdsJson
      : attempt.mathModule1QuestionIdsJson) ?? "[]",
    []
  );
}

/** Module time limit: custom mocks choose their own, everything else uses the module's. */
function stageSeconds(
  attempt: CustomMockFields & { customOptionsJson?: string | null },
  section: "RW" | "MATH",
  moduleSeconds: number | undefined
): number {
  if (attempt.attemptType === "CUSTOM_MOCK") {
    return customModuleSeconds(section, parseCustomOptions(attempt.customOptionsJson));
  }
  return moduleSeconds ?? (section === "RW" ? RW_TIME_LIMIT_SECONDS : MATH_TIME_LIMIT_SECONDS);
}

/** Module 2 size and skill areas for a CUSTOM_MOCK (undefined = standard module). */
function customModule2Shape(
  attempt: CustomMockFields & { customOptionsJson?: string | null },
  section: "RW" | "MATH"
) {
  if (attempt.attemptType !== "CUSTOM_MOCK") return undefined;
  const options = parseCustomOptions(attempt.customOptionsJson);
  return {
    size: customModuleSize(section, options.length),
    domains: sectionDomains(section, options.domains),
  };
}

/** A FULL_SECTION test, or a custom mock limited to one section, ends after that section. */
function onlySection(attempt: { attemptType: string; singleModuleSection: string | null }) {
  if (attempt.attemptType !== "FULL_SECTION" && attempt.attemptType !== "CUSTOM_MOCK") return null;
  return attempt.singleModuleSection === "RW" || attempt.singleModuleSection === "MATH"
    ? attempt.singleModuleSection
    : null;
}

/** Module 2 difficulty mix for a CUSTOM_MOCK (undefined = default tier ratios). */
function customModule2Mix(attempt: CustomMockFields) {
  if (attempt.attemptType !== "CUSTOM_MOCK") return undefined;
  const level = isCustomLevel(attempt.customDifficulty)
    ? attempt.customDifficulty
    : "STANDARD";
  return customMixFor(level).m2 ?? undefined;
}

async function completionScoreFields(
  tx: any,
  attempt: {
    id: string;
    userId: string;
    examId: string | null;
    attemptType: string;
    module2Mode: string;
    examMode: string;
    exam?: { category?: string | null } | null;
  }
) {
  const earlier = attempt.examId
    ? await tx.testAttempt.count({
        where: {
          userId: attempt.userId,
          examId: attempt.examId,
          status: "COMPLETED",
          id: { not: attempt.id },
        },
      })
    : 0;
  return {
    scoreCurveVersion: SCORE_CURVE_VERSION,
    scoreKind: decideScoreKind({
      attemptType: attempt.attemptType,
      module2Mode: attempt.module2Mode,
      examMode: attempt.examMode,
      examCategory: attempt.exam?.category ?? null,
      hasEarlierCompletedOnSameExam: earlier > 0,
    }),
  };
}

/**
 * Dynamically assembles Module 2 question IDs following real DSAT difficulty ratios
 * and domain balance, strictly excluding any question IDs used in Module 1.
 * Ratio for HARD: ~10% EASY, ~35% MEDIUM, ~55% HARD
 * Ratio for EASY: ~55% EASY, ~35% MEDIUM, ~10% HARD
 */
export async function assembleDynamicModule2QuestionIds(
  tx: any,
  section: "RW" | "MATH",
  tier: "EASY" | "HARD",
  excludeQuestionIds: string[],
  examId?: string | null,
  mix?: { EASY: number; MEDIUM: number; HARD: number },
  shape?: { size: number; domains: string[] }
): Promise<string[]> {
  const targetCount = shape?.size ?? (section === "RW" ? 27 : 22);
  const inDomains = shape?.domains.length ? { domain: { in: shape.domains } } : {};

  // Real DSAT targets by default; an explicit mix overrides the tier ratios.
  const targetEasy = mix
    ? Math.round(targetCount * mix.EASY)
    : tier === "HARD"
      ? Math.max(1, Math.round(targetCount * 0.10))
      : Math.max(1, Math.round(targetCount * 0.55));
  const targetMed = mix
    ? Math.round(targetCount * mix.MEDIUM)
    : Math.max(1, Math.round(targetCount * 0.35));
  const targetHard = Math.max(0, targetCount - targetEasy - targetMed);

  const [easyPool, medPool, hardPool] = await Promise.all([
    tx.question.findMany({
      where: unreservedWhere({
        section,
        difficulty: "EASY",
        id: { notIn: excludeQuestionIds },
        ...inDomains,
      }),
      select: { id: true, domain: true },
    }),
    tx.question.findMany({
      where: unreservedWhere({
        section,
        difficulty: "MEDIUM",
        id: { notIn: excludeQuestionIds },
        ...inDomains,
      }),
      select: { id: true, domain: true },
    }),
    tx.question.findMany({
      where: unreservedWhere({
        section,
        difficulty: "HARD",
        id: { notIn: excludeQuestionIds },
        ...inDomains,
      }),
      select: { id: true, domain: true },
    }),
  ]);

  // An explicit mix fills shortages in difficulty order (nearest harder, then easier).
  if (mix) {
    const tagged = [
      ...easyPool.map((q: { id: string }) => ({ id: q.id, difficulty: "EASY" })),
      ...medPool.map((q: { id: string }) => ({ id: q.id, difficulty: "MEDIUM" })),
      ...hardPool.map((q: { id: string }) => ({ id: q.id, difficulty: "HARD" })),
    ];
    return pickByMix(tagged, targetCount, mix, new Set(), Math.random);
  }

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const selectedIds = new Set<string>();

  const pickFromPool = (pool: Array<{ id: string }>, count: number) => {
    if (selectedIds.size >= count) return;
    const shuffled = shuffle(pool);
    for (const q of shuffled) {
      if (selectedIds.size >= targetCount) break;
      if (!selectedIds.has(q.id)) {
        selectedIds.add(q.id);
        if (selectedIds.size >= count) break;
      }
    }
  };

  // Primary picks by difficulty ratio
  pickFromPool(easyPool, targetEasy);
  pickFromPool(medPool, selectedIds.size + targetMed);
  pickFromPool(hardPool, selectedIds.size + targetHard);

  // Fallback if difficulty buckets ran short
  if (selectedIds.size < targetCount) {
    const allRemaining = [...easyPool, ...medPool, ...hardPool].filter(
      (q) => !selectedIds.has(q.id)
    );
    for (const q of shuffle(allRemaining)) {
      if (selectedIds.size >= targetCount) break;
      selectedIds.add(q.id);
    }
  }

  return shuffle(Array.from(selectedIds));
}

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
  forceNew = false,
  options?: {
    module2Mode?: Module2RoutingMode;
    examMode?: "STRICT" | "FLEXIBLE";
  }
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
      module2Mode: options?.module2Mode ?? "ADAPTIVE",
      examMode: options?.examMode ?? "STRICT",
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
      customOptionsJson: true,
    },
  });

  if (!attempt || attempt.userId !== userId || attempt.status === "COMPLETED") {
    return;
  }
  if (parseCustomOptions(attempt.customOptionsJson).timing === "UNTIMED") return;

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
          stageSeconds(attempt, "MATH", mathM1?.timeLimitSeconds),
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
        effectiveTier,
        attempt.singleModuleSection === "MATH" ? "MATH" : "RW"
      );

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: attempt.currentStage },
        data: {
          status: "COMPLETED",
          currentStage: "DONE",
          ...(await completionScoreFields(tx, attempt)),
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

    const isCustomMock = attempt.attemptType === "CUSTOM_MOCK";
    const loadModule1Questions = async (section: "RW" | "MATH") => {
      const ids = getModule1QuestionIds(attempt, section);
      if (ids === null) return findModule(section, 1, "BASE")?.questions ?? [];
      return tx.question.findMany({
        where: { id: { in: ids } },
        select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
      });
    };

    if (attempt.currentStage === "RW_M1") {
      let questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
      if (attempt.attemptType === "FULL_SECTION" && attempt.customQuestionIdsJson) {
        const customIds = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
        questions = await tx.question.findMany({
          where: { id: { in: customIds } },
          select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
        });
      } else {
        questions = await loadModule1Questions("RW");
      }
      const correctCount = await gradeQuestionsInTx(questions);

      const refreshedAnswers = await tx.userAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const evalResult = evaluateModule1Performance(
        questions,
        refreshedAnswers,
        "RW",
        (attempt.module2Mode as Module2RoutingMode) ?? "ADAPTIVE"
      );
      const tier = evalResult.routedTier;
      const nextMod = findModule("RW", 2, tier);

      // If pre-built Module 2 is short or empty (or FULL_SECTION), dynamically assemble Module 2
      let dynamicQuestionIds: string[] | null = null;
      if (attempt.attemptType === "FULL_SECTION" || isCustomMock || !nextMod || nextMod.questions.length < 15) {
        const usedIds = questions.map((q) => q.id);
        dynamicQuestionIds = await assembleDynamicModule2QuestionIds(
          tx,
          "RW",
          tier,
          usedIds,
          attempt.examId,
          customModule2Mix(attempt),
          customModule2Shape(attempt, "RW")
        );
      }

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "RW_M1" },
        data: {
          currentStage: "RW_M2",
          rwModule2Tier: tier,
          rwModule1RawScore: evalResult.rawCorrect,
          rwModule1WeightedPct: evalResult.weightedPct,
          rwModule2QuestionIdsJson: dynamicQuestionIds
            ? JSON.stringify(dynamicQuestionIds)
            : null,
          stageStartedAt: new Date(),
          stageTimeRemainingSec: stageSeconds(attempt, "RW", nextMod?.timeLimitSeconds),
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, routedTier: tier, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "RW_M2") {
      const tier = attempt.rwModule2Tier === "HARD" ? "HARD" : "EASY";
      let m2Questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
      if (attempt.rwModule2QuestionIdsJson) {
        const ids = safeJsonParse<string[]>(attempt.rwModule2QuestionIdsJson, []);
        m2Questions = await tx.question.findMany({
          where: { id: { in: ids } },
          select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
        });
      } else {
        const rwM2 = findModule("RW", 2, tier);
        m2Questions = rwM2?.questions ?? [];
      }
      await gradeQuestionsInTx(m2Questions);

      // If FULL_SECTION for RW, complete test here! Compute real 200–800 score and skip Break/Math
      if (onlySection(attempt) === "RW") {
        let m1Questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
        if (attempt.attemptType === "CUSTOM_MOCK") {
          m1Questions = await loadModule1Questions("RW");
        } else if (attempt.customQuestionIdsJson) {
          const m1Ids = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
          m1Questions = await tx.question.findMany({
            where: { id: { in: m1Ids } },
            select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
          });
        }
        const allRwQuestions = [...m1Questions, ...m2Questions];
        const refreshedAnswers = await tx.userAnswer.findMany({
          where: { attemptId: attempt.id },
        });
        const rwScore = calculateSectionScaledScore(
          allRwQuestions,
          refreshedAnswers,
          tier,
          "RW"
        );

        const lock = await tx.testAttempt.updateMany({
          where: { id: attempt.id, currentStage: "RW_M2" },
          data: {
            status: "COMPLETED",
            currentStage: "DONE",
            ...(await completionScoreFields(tx, attempt)),
            stageTimeRemainingSec: 0,
            rwScore,
            mathScore: null,
            totalScore: null,
            completedAt: new Date(),
          },
        });

        const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
        return { attempt: updated, alreadyTransitioned: lock.count === 0 };
      }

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
          stageTimeRemainingSec: stageSeconds(attempt, "MATH", mathM1?.timeLimitSeconds),
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "MATH_M1") {
      let questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
      if (attempt.attemptType === "FULL_SECTION" && attempt.customQuestionIdsJson) {
        const customIds = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
        questions = await tx.question.findMany({
          where: { id: { in: customIds } },
          select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
        });
      } else {
        questions = await loadModule1Questions("MATH");
      }
      const correctCount = await gradeQuestionsInTx(questions);

      const refreshedAnswers = await tx.userAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const evalResult = evaluateModule1Performance(
        questions,
        refreshedAnswers,
        "MATH",
        (attempt.module2Mode as Module2RoutingMode) ?? "ADAPTIVE"
      );
      const tier = evalResult.routedTier;
      const nextMod = findModule("MATH", 2, tier);

      let dynamicQuestionIds: string[] | null = null;
      if (attempt.attemptType === "FULL_SECTION" || isCustomMock || !nextMod || nextMod.questions.length < 15) {
        const usedIds = questions.map((q) => q.id);
        dynamicQuestionIds = await assembleDynamicModule2QuestionIds(
          tx,
          "MATH",
          tier,
          usedIds,
          attempt.examId,
          customModule2Mix(attempt),
          customModule2Shape(attempt, "MATH")
        );
      }

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "MATH_M1" },
        data: {
          currentStage: "MATH_M2",
          mathModule2Tier: tier,
          mathModule1RawScore: evalResult.rawCorrect,
          mathModule1WeightedPct: evalResult.weightedPct,
          mathModule2QuestionIdsJson: dynamicQuestionIds
            ? JSON.stringify(dynamicQuestionIds)
            : null,
          stageStartedAt: new Date(),
          stageTimeRemainingSec: stageSeconds(attempt, "MATH", nextMod?.timeLimitSeconds),
        },
      });

      const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
      return { attempt: updated, routedTier: tier, alreadyTransitioned: lock.count === 0 };
    }

    if (attempt.currentStage === "MATH_M2") {
      const mathTier = attempt.mathModule2Tier === "HARD" ? "HARD" : "EASY";
      let mathM2Questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
      if (attempt.mathModule2QuestionIdsJson) {
        const ids = safeJsonParse<string[]>(attempt.mathModule2QuestionIdsJson, []);
        mathM2Questions = await tx.question.findMany({
          where: { id: { in: ids } },
          select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
        });
      } else {
        const mathM2 = findModule("MATH", 2, mathTier);
        mathM2Questions = mathM2?.questions ?? [];
      }
      await gradeQuestionsInTx(mathM2Questions);

      // If FULL_SECTION for Math, complete test here! Compute real 200–800 score and skip RW
      if (onlySection(attempt) === "MATH") {
        let m1Questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
        if (attempt.attemptType === "CUSTOM_MOCK") {
          m1Questions = await loadModule1Questions("MATH");
        } else if (attempt.customQuestionIdsJson) {
          const m1Ids = safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
          m1Questions = await tx.question.findMany({
            where: { id: { in: m1Ids } },
            select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
          });
        }
        const allMathQuestions = [...m1Questions, ...mathM2Questions];
        const refreshedAnswers = await tx.userAnswer.findMany({
          where: { attemptId: attempt.id },
        });
        const mathScore = calculateSectionScaledScore(
          allMathQuestions,
          refreshedAnswers,
          mathTier,
          "MATH"
        );

        const lock = await tx.testAttempt.updateMany({
          where: { id: attempt.id, currentStage: "MATH_M2" },
          data: {
            status: "COMPLETED",
            currentStage: "DONE",
            ...(await completionScoreFields(tx, attempt)),
            stageTimeRemainingSec: 0,
            rwScore: null,
            mathScore,
            totalScore: null,
            completedAt: new Date(),
          },
        });

        const updated = await tx.testAttempt.findUnique({ where: { id: attempt.id } });
        return { attempt: updated, alreadyTransitioned: lock.count === 0 };
      }

      const rwTier = attempt.rwModule2Tier === "HARD" ? "HARD" : "EASY";
      const rwM1Questions = await loadModule1Questions("RW");
      let rwM2Questions: Array<{ id: string; questionType: string; correctAnswer: string; difficulty: string }> = [];
      if (attempt.rwModule2QuestionIdsJson) {
        const ids = safeJsonParse<string[]>(attempt.rwModule2QuestionIdsJson, []);
        rwM2Questions = await tx.question.findMany({
          where: { id: { in: ids } },
          select: { id: true, questionType: true, correctAnswer: true, difficulty: true },
        });
      } else {
        const rwM2 = findModule("RW", 2, rwTier);
        rwM2Questions = rwM2?.questions ?? [];
      }
      const mathM1Questions = await loadModule1Questions("MATH");

      const allRwQuestions = [...rwM1Questions, ...rwM2Questions];
      const allMathQuestions = [...mathM1Questions, ...mathM2Questions];

      const refreshedAnswers = await tx.userAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const rwScore = calculateSectionScaledScore(
        allRwQuestions,
        refreshedAnswers,
        rwTier,
        "RW"
      );
      const mathScore = calculateSectionScaledScore(
        allMathQuestions,
        refreshedAnswers,
        mathTier,
        "MATH"
      );
      const totalScore = calculateTotalScore(rwScore, mathScore);

      const lock = await tx.testAttempt.updateMany({
        where: { id: attempt.id, currentStage: "MATH_M2" },
        data: {
          status: "COMPLETED",
          currentStage: "DONE",
          ...(await completionScoreFields(tx, attempt)),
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

  const isRwM2WithDynamic =
    attempt.currentStage === "RW_M2" && Boolean(attempt.rwModule2QuestionIdsJson);
  const isMathM2WithDynamic =
    attempt.currentStage === "MATH_M2" && Boolean(attempt.mathModule2QuestionIdsJson);

  const usesCustomQuestionIds =
    (attempt.attemptType === "SINGLE_MODULE" || attempt.attemptType === "FULL_SECTION") &&
    Boolean(attempt.customQuestionIdsJson);
  const customMockM1Ids =
    attempt.currentStage === "RW_M1" || attempt.currentStage === "MATH_M1"
      ? getModule1QuestionIds(attempt, attempt.currentStage === "RW_M1" ? "RW" : "MATH")
      : null;
  const isRwM1WithCustom =
    attempt.currentStage === "RW_M1" && (usesCustomQuestionIds || customMockM1Ids !== null);
  const isMathM1WithCustom =
    attempt.currentStage === "MATH_M1" && (usesCustomQuestionIds || customMockM1Ids !== null);

  if (isRwM1WithCustom || isMathM1WithCustom) {
    const customIds =
      customMockM1Ids ?? safeJsonParse<string[]>(attempt.customQuestionIdsJson, []);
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

    activeModule = {
      id: `custom-${attempt.currentStage}`,
      section: isRwM1WithCustom ? "RW" : "MATH",
      moduleNumber: 1,
      difficultyTier: "BASE",
      timeLimitSeconds: stageSeconds(attempt, isRwM1WithCustom ? "RW" : "MATH", undefined),
    };
  } else if (isRwM2WithDynamic || isMathM2WithDynamic) {
    const ids = safeJsonParse<string[]>(
      (isRwM2WithDynamic
        ? attempt.rwModule2QuestionIdsJson
        : attempt.mathModule2QuestionIdsJson)!,
      []
    );
    const rawQs = await prisma.question.findMany({
      where: { id: { in: ids } },
      select: ACTIVE_QUESTION_SELECT,
    });
    const byId = new Map(rawQs.map((q) => [q.id, q]));
    questions = ids
      .map((id, idx) => {
        const q = byId.get(id);
        return q
          ? serializeActiveQuestion({ ...q, orderInModule: idx + 1 })
          : null;
      })
      .filter((q): q is NonNullable<typeof q> => Boolean(q));

    activeModule = {
      id: `dynamic-${attempt.currentStage}`,
      section: isRwM2WithDynamic ? "RW" : "MATH",
      moduleNumber: 2,
      difficultyTier: (isRwM2WithDynamic ? attempt.rwModule2Tier : attempt.mathModule2Tier) ?? "BASE",
      timeLimitSeconds: stageSeconds(attempt, isRwM2WithDynamic ? "RW" : "MATH", undefined),
    };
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

  const isCompleted = attempt.status === "COMPLETED";

  const normalizedAttempt = {
    ...attempt,
    untimed: parseCustomOptions(attempt.customOptionsJson).timing === "UNTIMED",
    rwModule2Tier: isCompleted ? attempt.rwModule2Tier : null,
    mathModule2Tier: isCompleted ? attempt.mathModule2Tier : null,
    rwModule1RawScore: isCompleted ? attempt.rwModule1RawScore : null,
    rwModule1WeightedPct: isCompleted ? attempt.rwModule1WeightedPct : null,
    mathModule1RawScore: isCompleted ? attempt.mathModule1RawScore : null,
    mathModule1WeightedPct: isCompleted ? attempt.mathModule1WeightedPct : null,
    exam: attempt.exam ?? (attempt.attemptType === "CUSTOM_MOCK" ? {
      id: "custom-mock",
      title: `Custom Mock: ${customLevelLabel(attempt.customDifficulty) ?? "Standard"}`,
    } : {
      id: "single-module",
      title: `Single Module Test: ${
        attempt.singleModuleSection === "MATH" ? "Math" : "Reading & Writing"
      } (${attempt.singleModuleTier ?? "BASE"})`,
    }),
  };

  return {
    attempt: normalizedAttempt,
    activeModule,
    questions,
    savedAnswers,
  };
}
