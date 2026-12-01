import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  RW_M1_QUESTIONS,
  RW_M2_EASY_QUESTIONS,
  RW_M2_HARD_QUESTIONS,
  type SeedQuestionInput,
} from "./seed-data-rw";
import {
  MATH_M1_QUESTIONS,
  MATH_M2_EASY_QUESTIONS,
  MATH_M2_HARD_QUESTIONS,
  STANDALONE_PRACTICE_QUESTIONS,
} from "./seed-data-math";
import { EXTRA_TAXONOMY_QUESTIONS } from "./seed-data-practice";
import {
  calculateSectionScaledScore,
  calculateTotalScore,
  gradeQuestionAnswer,
} from "../src/lib/scoring";
import { computeQuestionContentHash } from "../src/lib/content-hash";

const prisma = new PrismaClient();

function toQuestionCreateData(
  q: SeedQuestionInput,
  moduleId: string | null,
  orderInModule: number | null
) {
  return {
    moduleId,
    orderInModule,
    section: q.section,
    domain: q.domain,
    skill: q.skill,
    difficulty: q.difficulty,
    questionType: q.questionType,
    passageText: q.passageText ?? null,
    imageUrl: q.imageUrl ?? null,
    promptText: q.promptText,
    optionsJson: q.options ? JSON.stringify(q.options) : null,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    status: "PUBLISHED",
  };
}

async function main() {
  console.log("Seeding SwitchPrep SAT database (idempotent)...");

  // 1. Demo Users (idempotent upserts — never wipes existing data)
  const now = new Date();
  const studentPasswordHash = await bcrypt.hash("student123", 10);
  const proPasswordHash = await bcrypt.hash("pro123", 10);
  const adminPasswordHash = await bcrypt.hash("admin123", 10);

  const student = await prisma.user.upsert({
    where: { email: "student@satprep.com" },
    update: { emailVerified: now },
    create: {
      name: "Alex Rivera",
      email: "student@satprep.com",
      passwordHash: studentPasswordHash,
      role: "STUDENT",
      subscriptionTier: "FREE",
      targetScore: 1450,
      emailVerified: now,
    },
  });

  await prisma.user.upsert({
    where: { email: "pro@satprep.com" },
    update: { emailVerified: now, subscriptionTier: "PRO" },
    create: {
      name: "Jordan Chen",
      email: "pro@satprep.com",
      passwordHash: proPasswordHash,
      role: "STUDENT",
      subscriptionTier: "PRO",
      targetScore: 1550,
      emailVerified: now,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@satprep.com" },
    update: { emailVerified: now, role: "ADMIN" },
    create: {
      name: "Dr. Elena Vance",
      email: "admin@satprep.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      subscriptionTier: "PRO",
      targetScore: 1600,
      emailVerified: now,
    },
  });

  // 2. Full-Length Adaptive Mock Exam ("Official-Style Practice Test 1") — only if not already seeded
  const existingExam = await prisma.exam.findFirst({
    where: { title: "Official-Style Practice Test 1" },
  });

  if (!existingExam) {
    const exam1 = await prisma.exam.create({
      data: {
        title: "Official-Style Practice Test 1",
        description:
          "Full-length adaptive Digital SAT simulation featuring Reading & Writing and Math modules with realistic Bluebook timing, Desmos calculator, and adaptive Module 2 routing.",
        isPublished: true,
        isDiagnostic: true,
        orderIndex: 1,
      },
    });

  const rwM1 = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "RW",
      moduleNumber: 1,
      difficultyTier: "BASE",
      timeLimitSeconds: 1920,
    },
  });
  const rwM2Easy = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "RW",
      moduleNumber: 2,
      difficultyTier: "EASY",
      timeLimitSeconds: 1920,
    },
  });
  const rwM2Hard = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "RW",
      moduleNumber: 2,
      difficultyTier: "HARD",
      timeLimitSeconds: 1920,
    },
  });

  const mathM1 = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "MATH",
      moduleNumber: 1,
      difficultyTier: "BASE",
      timeLimitSeconds: 2100,
    },
  });
  const mathM2Easy = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "MATH",
      moduleNumber: 2,
      difficultyTier: "EASY",
      timeLimitSeconds: 2100,
    },
  });
  const mathM2Hard = await prisma.module.create({
    data: {
      examId: exam1.id,
      section: "MATH",
      moduleNumber: 2,
      difficultyTier: "HARD",
      timeLimitSeconds: 2100,
    },
  });

  // Insert 60 exam questions (10 per module)
  const insertModuleQuestions = async (
    moduleId: string,
    items: SeedQuestionInput[]
  ) => {
    const created = [];
    for (let i = 0; i < items.length; i++) {
      const q = await prisma.question.create({
        data: toQuestionCreateData(items[i], moduleId, i + 1),
      });
      created.push(q);
    }
    return created;
  };

  const createdRwM1 = await insertModuleQuestions(rwM1.id, RW_M1_QUESTIONS);
  await insertModuleQuestions(rwM2Easy.id, RW_M2_EASY_QUESTIONS);
  const createdRwM2Hard = await insertModuleQuestions(rwM2Hard.id, RW_M2_HARD_QUESTIONS);

  const createdMathM1 = await insertModuleQuestions(mathM1.id, MATH_M1_QUESTIONS);
  await insertModuleQuestions(mathM2Easy.id, MATH_M2_EASY_QUESTIONS);
  const createdMathM2Hard = await insertModuleQuestions(mathM2Hard.id, MATH_M2_HARD_QUESTIONS);

  // 3. Standalone Practice Bank Questions (covering all official DSAT skills)
  for (const q of [...STANDALONE_PRACTICE_QUESTIONS, ...EXTRA_TAXONOMY_QUESTIONS]) {
    await prisma.question.create({
      data: toQuestionCreateData(q, null, null),
    });
  }

  // 4. Seed 1 Completed Historical TestAttempt for the demo student
  //    (Routes into HARD Module 2 for both RW and Math, with realistic misses for Mistake Bank)
  const completedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const startedAt = new Date(completedAt.getTime() - 95 * 60 * 1000);

  const rwQuestions = [...createdRwM1, ...createdRwM2Hard];
  const mathQuestions = [...createdMathM1, ...createdMathM2Hard];

  const rwWrongIndices = new Set([5, 13, 17]); // 17/20 correct -> HARD route
  const mathWrongIndices = new Set([9, 12, 16, 18]); // 16/20 correct -> HARD route

  const pickWrongChoice = (correct: string, qType: string) => {
    if (qType === "SPR") return "99";
    return correct === "A" ? "B" : "A";
  };

  const rwAnswers = rwQuestions.map((q, idx) => {
    const selectedAnswer = rwWrongIndices.has(idx)
      ? pickWrongChoice(q.correctAnswer, q.questionType)
      : q.correctAnswer;
    return {
      question: q,
      selectedAnswer,
      isCorrect: gradeQuestionAnswer(q.questionType, selectedAnswer, q.correctAnswer),
      timeSpentSeconds: 55 + (idx % 4) * 18,
    };
  });

  const mathAnswers = mathQuestions.map((q, idx) => {
    const selectedAnswer = mathWrongIndices.has(idx)
      ? pickWrongChoice(q.correctAnswer, q.questionType)
      : q.correctAnswer;
    return {
      question: q,
      selectedAnswer,
      isCorrect: gradeQuestionAnswer(q.questionType, selectedAnswer, q.correctAnswer),
      timeSpentSeconds: 65 + (idx % 5) * 20,
    };
  });

  const rwScore = calculateSectionScaledScore(
    rwQuestions,
    rwAnswers.map((a) => ({ questionId: a.question.id, selectedAnswer: a.selectedAnswer })),
    "HARD",
    "RW"
  );
  const mathScore = calculateSectionScaledScore(
    mathQuestions,
    mathAnswers.map((a) => ({ questionId: a.question.id, selectedAnswer: a.selectedAnswer })),
    "HARD",
    "MATH"
  );
  const totalScore = calculateTotalScore(rwScore, mathScore);

  const historicalAttempt = await prisma.testAttempt.create({
    data: {
      userId: student.id,
      examId: exam1.id,
      status: "COMPLETED",
      currentStage: "DONE",
      rwModule2Tier: "HARD",
      mathModule2Tier: "HARD",
      stageStartedAt: completedAt,
      stageTimeRemainingSec: 0,
      rwScore,
      mathScore,
      totalScore,
      startedAt,
      completedAt,
    },
  });

  for (const ans of [...rwAnswers, ...mathAnswers]) {
    await prisma.userAnswer.create({
      data: {
        attemptId: historicalAttempt.id,
        userId: student.id,
        questionId: ans.question.id,
        mode: "MOCK",
        selectedAnswer: ans.selectedAnswer,
        eliminatedOptionsJson: "[]",
        highlightsJson: "[]",
        isFlagged: false,
        isCorrect: ans.isCorrect,
        timeSpentSeconds: ans.timeSpentSeconds,
      },
    });
  }

  console.log(
    `Seeded "${exam1.title}" (60 exam Qs + practice Qs), Historical Score=${totalScore} (RW=${rwScore}, Math=${mathScore})`
  );
  } else {
    console.log(`"${existingExam.title}" already exists; skipping destructive re-seed.`);
  }

  // 5. Backfill contentHash for any existing questions missing it (safe & idempotent)
  const missingHashQuestions = await prisma.question.findMany({
    where: { contentHash: null },
    select: {
      id: true,
      section: true,
      passageText: true,
      promptText: true,
      correctAnswer: true,
    },
  });

  if (missingHashQuestions.length > 0) {
    const existingHashes = new Set(
      (
        await prisma.question.findMany({
          where: { contentHash: { not: null } },
          select: { contentHash: true },
        })
      )
        .map((q) => q.contentHash)
        .filter((h): h is string => Boolean(h))
    );

    let backfilled = 0;
    for (const q of missingHashQuestions) {
      const hash = computeQuestionContentHash({
        section: q.section,
        passageText: q.passageText,
        promptText: q.promptText,
        correctAnswer: q.correctAnswer,
      });
      if (existingHashes.has(hash)) continue;
      existingHashes.add(hash);
      await prisma.question.update({
        where: { id: q.id },
        data: { contentHash: hash },
      });
      backfilled++;
    }
    console.log(`Backfilled contentHash on ${backfilled} existing questions.`);
  }

  console.log("Seed complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
