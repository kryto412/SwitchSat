import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { RW_TIME_LIMIT_SECONDS } from "@/lib/constants";
import { customMixFor, pickByMix, type CustomLevel } from "@/lib/custom-mock";
import { unreservedWhere } from "@/lib/question-pool";

const MODULE_SIZE = { RW: 27, MATH: 22 } as const;

export async function startCustomMock(
  userId: string,
  input: { level: CustomLevel; examMode: "STRICT" | "FLEXIBLE" }
) {
  const { m1, route } = customMixFor(input.level);

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true },
  });
  const seenIds = new Set(userAnswers.map((a) => a.questionId));

  const [rwPool, mathPool] = await Promise.all(
    (["RW", "MATH"] as const).map((section) =>
      prisma.question.findMany({
        where: unreservedWhere({ section }),
        select: { id: true, difficulty: true },
      })
    )
  );

  if (rwPool.length === 0 || mathPool.length === 0) {
    throw new ApiError(
      "NO_QUESTIONS",
      "Not enough questions available for a custom mock.",
      404
    );
  }

  const rwIds = pickByMix(rwPool, MODULE_SIZE.RW, m1, seenIds, Math.random);
  const mathIds = pickByMix(mathPool, MODULE_SIZE.MATH, m1, seenIds, Math.random);

  return prisma.testAttempt.create({
    data: {
      userId,
      examId: null,
      attemptType: "CUSTOM_MOCK",
      customDifficulty: input.level,
      rwModule1QuestionIdsJson: JSON.stringify(rwIds),
      mathModule1QuestionIdsJson: JSON.stringify(mathIds),
      status: "IN_PROGRESS",
      currentStage: "RW_M1",
      examMode: input.examMode,
      module2Mode: route,
      stageStartedAt: new Date(),
      stageTimeRemainingSec: RW_TIME_LIMIT_SECONDS,
    },
  });
}
