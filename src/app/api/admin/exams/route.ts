import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MATH_TIME_LIMIT_SECONDS, RW_TIME_LIMIT_SECONDS } from "@/lib/constants";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const exams = await prisma.exam.findMany({
    orderBy: { orderIndex: "asc" },
    include: {
      modules: {
        orderBy: [{ section: "desc" }, { moduleNumber: "asc" }, { difficultyTier: "asc" }],
        include: {
          _count: { select: { questions: true } },
        },
      },
      _count: { select: { attempts: true } },
    },
  });

  return NextResponse.json({ exams });
}

const createExamSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(5).max(500),
  isPublished: z.boolean().optional(),
  isDiagnostic: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createExamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid exam input", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const count = await prisma.exam.count();

  const exam = await prisma.exam.create({
    data: {
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      isPublished: parsed.data.isPublished ?? false,
      isDiagnostic: parsed.data.isDiagnostic ?? false,
      orderIndex: count + 1,
      modules: {
        create: [
          { section: "RW", moduleNumber: 1, difficultyTier: "BASE", timeLimitSeconds: RW_TIME_LIMIT_SECONDS },
          { section: "RW", moduleNumber: 2, difficultyTier: "EASY", timeLimitSeconds: RW_TIME_LIMIT_SECONDS },
          { section: "RW", moduleNumber: 2, difficultyTier: "HARD", timeLimitSeconds: RW_TIME_LIMIT_SECONDS },
          { section: "MATH", moduleNumber: 1, difficultyTier: "BASE", timeLimitSeconds: MATH_TIME_LIMIT_SECONDS },
          { section: "MATH", moduleNumber: 2, difficultyTier: "EASY", timeLimitSeconds: MATH_TIME_LIMIT_SECONDS },
          { section: "MATH", moduleNumber: 2, difficultyTier: "HARD", timeLimitSeconds: MATH_TIME_LIMIT_SECONDS },
        ],
      },
    },
    include: {
      modules: true,
    },
  });

  return NextResponse.json({ exam }, { status: 201 });
}

const patchExamSchema = z.object({
  examId: z.string().min(1),
  isPublished: z.boolean().optional(),
  title: z.string().min(3).max(120).optional(),
  description: z.string().min(5).max(500).optional(),
});

export async function PATCH(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchExamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { examId, ...rest } = parsed.data;
  const exam = await prisma.exam.update({
    where: { id: examId },
    data: rest,
  });

  return NextResponse.json({ exam });
}
