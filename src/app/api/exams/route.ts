import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const exams = await prisma.exam.findMany({
    where: { isPublished: true },
    orderBy: { orderIndex: "asc" },
    include: {
      modules: {
        select: {
          id: true,
          section: true,
          moduleNumber: true,
          difficultyTier: true,
          _count: { select: { questions: true } },
        },
      },
      attempts: {
        where: { userId: session.user.id },
        orderBy: { startedAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          currentStage: true,
          totalScore: true,
          rwScore: true,
          mathScore: true,
          completedAt: true,
        },
      },
    },
  });

  // One grouped query for the current user's completed exams (no N+1).
  const completed = await prisma.testAttempt.groupBy({
    by: ["examId"],
    where: { userId: session.user.id, status: "COMPLETED", examId: { not: null } },
  });
  const completedIds = new Set(completed.map((c) => c.examId));

  return NextResponse.json({
    exams: exams.map((e) => ({ ...e, completedByMe: completedIds.has(e.id) })),
  });
}
