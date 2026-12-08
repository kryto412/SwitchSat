import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import {
  customMixFor,
  customModuleSeconds,
  customModuleSize,
  pickByMix,
  sectionDomains,
  type CustomLevel,
  type CustomOptions,
  type CustomSection,
} from "@/lib/custom-mock";
import { unreservedWhere } from "@/lib/question-pool";

export async function startCustomMock(
  userId: string,
  input: {
    level: CustomLevel;
    examMode: "STRICT" | "FLEXIBLE";
    section?: CustomSection;
    length?: CustomOptions["length"];
    timing?: CustomOptions["timing"];
    domains?: string[];
  }
) {
  const { m1, route } = customMixFor(input.level);
  const section = input.section ?? "BOTH";
  const options: CustomOptions = {
    length: input.length ?? "FULL",
    timing: input.timing ?? "STANDARD",
    domains: input.domains ?? [],
  };
  const sections: Array<"RW" | "MATH"> = section === "BOTH" ? ["RW", "MATH"] : [section];

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId },
    select: { questionId: true },
  });
  const seenIds = new Set(userAnswers.map((a) => a.questionId));

  const module1: Record<"RW" | "MATH", string[] | null> = { RW: null, MATH: null };
  for (const s of sections) {
    const domains = sectionDomains(s, options.domains);
    const pool = await prisma.question.findMany({
      where: unreservedWhere({ section: s, ...(domains.length ? { domain: { in: domains } } : {}) }),
      select: { id: true, difficulty: true },
    });
    const size = customModuleSize(s, options.length);
    // A skill focus needs enough questions for both modules without repeats.
    if (pool.length === 0 || (domains.length && pool.length < size * 2)) {
      throw new ApiError(
        "NO_QUESTIONS",
        "Not enough questions available for a custom mock. Pick more skill areas.",
        404
      );
    }
    module1[s] = pickByMix(pool, size, m1, seenIds, Math.random);
  }

  const first = sections[0];
  return prisma.testAttempt.create({
    data: {
      userId,
      examId: null,
      attemptType: "CUSTOM_MOCK",
      customDifficulty: input.level,
      customOptionsJson: JSON.stringify(options),
      singleModuleSection: section === "BOTH" ? null : section,
      rwModule1QuestionIdsJson: module1.RW && JSON.stringify(module1.RW),
      mathModule1QuestionIdsJson: module1.MATH && JSON.stringify(module1.MATH),
      status: "IN_PROGRESS",
      currentStage: first === "RW" ? "RW_M1" : "MATH_M1",
      examMode: input.examMode,
      module2Mode: route,
      stageStartedAt: new Date(),
      stageTimeRemainingSec: customModuleSeconds(first, options),
    },
  });
}
