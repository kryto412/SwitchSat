import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  parsePagination,
  withApiHandler,
} from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { questionInputSchema } from "@/lib/validation";

export const GET = withApiHandler("/api/admin/questions", async (req) => {
  await requireAdmin();

  const { searchParams } = new URL(req.url);
  const section = searchParams.get("section");
  const moduleId = searchParams.get("moduleId");
  const status = searchParams.get("status");
  const { page, limit, skip } = parsePagination(req.url, 50, 100);

  const where: Record<string, unknown> = {};
  if (section && section !== "ALL") where.section = section;
  if (status && status !== "ALL") where.status = status;
  if (moduleId === "STANDALONE") where.moduleId = null;
  else if (moduleId && moduleId !== "ALL") where.moduleId = moduleId;

  const [questions, total] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take: limit,
      include: {
        module: {
          select: {
            section: true,
            moduleNumber: true,
            difficultyTier: true,
            exam: { select: { title: true } },
          },
        },
      },
    }),
    prisma.question.count({ where }),
  ]);

  return apiSuccess({
    questions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const POST = withApiHandler("/api/admin/questions", async (req) => {
  await requireAdmin();

  const data = await parseJsonBody(req, questionInputSchema);
  if (data.questionType === "MCQ" && (!data.options || data.options.length < 2)) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "MCQ questions require options A-D.",
      400
    );
  }

  let orderInModule = data.orderInModule ?? null;
  if (data.moduleId && !orderInModule) {
    const count = await prisma.question.count({
      where: { moduleId: data.moduleId },
    });
    orderInModule = count + 1;
  }

  const question = await prisma.question.create({
    data: {
      moduleId: data.moduleId ?? null,
      orderInModule,
      section: data.section,
      domain: data.domain,
      skill: data.skill.trim(),
      difficulty: data.difficulty,
      questionType: data.questionType,
      passageText: data.passageText ?? null,
      imageUrl: data.imageUrl ?? null,
      promptText: data.promptText,
      optionsJson: data.options ? JSON.stringify(data.options) : null,
      correctAnswer: data.correctAnswer.trim(),
      explanation: data.explanation,
      status: "PUBLISHED",
    },
  });

  return apiSuccess({ question }, 201);
});

const bulkStatusSchema = z.object({
  questionIds: z.array(z.string().min(1)).min(1).max(500),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export const PATCH = withApiHandler("/api/admin/questions", async (req) => {
  const admin = await requireAdmin();
  const { questionIds, status } = await parseJsonBody(req, bulkStatusSchema);

  const result = await prisma.question.updateMany({
    where: { id: { in: questionIds } },
    data: { status },
  });

  await prisma.adminAuditLog.create({
    data: {
      actorId: admin.id,
      action: "BULK_QUESTION_STATUS_UPDATE",
      targetType: "Question",
      targetId: `${result.count} questions`,
      metadataJson: JSON.stringify({ status, count: result.count }),
    },
  });

  return apiSuccess({ updatedCount: result.count, status });
});

export const DELETE = withApiHandler("/api/admin/questions", async (req) => {
  await requireAdmin();

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    throw new ApiError("BAD_REQUEST", "Missing id parameter.", 400);
  }

  await prisma.question.delete({ where: { id } });
  return apiSuccess({ ok: true });
});
