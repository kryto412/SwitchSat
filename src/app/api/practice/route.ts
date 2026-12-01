import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { gradeQuestionAnswer } from "@/lib/scoring";
import { apiError } from "@/lib/api-utils";
import { unreservedWhere } from "@/lib/question-pool";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const section = searchParams.get("section"); // "RW" | "MATH" | "ALL"
  const domainsParam = searchParams.get("domains"); // comma-separated
  const difficulty = searchParams.get("difficulty"); // "EASY" | "MEDIUM" | "HARD" | "ALL"
  const status = searchParams.get("status") ?? "ALL"; // "ALL" | "UNSEEN" | "INCORRECT"
  const skill = searchParams.get("skill");
  const count = Math.min(50, Math.max(1, Number(searchParams.get("count") ?? 10)));

  const where: Record<string, unknown> = {};
  if (section && section !== "ALL") {
    where.section = section;
  }
  if (domainsParam) {
    const domains = domainsParam.split(",").map((d) => d.trim()).filter(Boolean);
    if (domains.length > 0) {
      where.domain = { in: domains };
    }
  }
  if (difficulty && difficulty !== "ALL") {
    where.difficulty = difficulty;
  }
  if (skill) {
    where.skill = skill;
  }

  const userAnswers = await prisma.userAnswer.findMany({
    where: { userId: session.user.id },
    select: { questionId: true, isCorrect: true },
  });

  const seenIds = new Set(userAnswers.map((a) => a.questionId));
  const incorrectIds = new Set(
    userAnswers.filter((a) => a.isCorrect === false).map((a) => a.questionId)
  );

  if (status === "UNSEEN") {
    where.id = { notIn: Array.from(seenIds) };
  } else if (status === "INCORRECT") {
    where.id = { in: Array.from(incorrectIds) };
  }

  const allMatching = await prisma.question.findMany({
    where: unreservedWhere(where),
    select: {
      id: true,
      section: true,
      domain: true,
      skill: true,
      difficulty: true,
      questionType: true,
      passageText: true,
      imageUrl: true,
      promptText: true,
      optionsJson: true,
    },
  });

  // Shuffle deterministically or randomly for practice variety
  const shuffled = [...allMatching].sort(() => Math.random() - 0.5).slice(0, count);

  return NextResponse.json({
    questions: shuffled,
    totalAvailable: allMatching.length,
  });
}

const submitPracticeSchema = z.object({
  questionId: z.string().min(1),
  selectedAnswer: z.string().min(1),
  timeSpentSeconds: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = submitPracticeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  const question = await prisma.question.findUnique({
    where: { id: parsed.data.questionId },
  });

  if (!question || question.moduleId !== null || question.status !== "PUBLISHED") {
    return apiError("NOT_FOUND", "Question not found.", 404);
  }

  const isCorrect = gradeQuestionAnswer(
    question.questionType,
    parsed.data.selectedAnswer,
    question.correctAnswer
  );

  await prisma.userAnswer.create({
    data: {
      attemptId: null,
      userId: session.user.id,
      questionId: question.id,
      mode: "PRACTICE",
      selectedAnswer: parsed.data.selectedAnswer,
      isCorrect,
      timeSpentSeconds: parsed.data.timeSpentSeconds ?? 0,
    },
  });

  return NextResponse.json({
    isCorrect,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
  });
}
