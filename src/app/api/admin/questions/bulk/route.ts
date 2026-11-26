import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { questionInputSchema } from "@/lib/validation";

const bulkSchema = z.object({
  moduleId: z.string().nullable().optional(),
  questions: z.array(questionInputSchema).min(1).max(100),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "JSON validation failed",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const targetModuleId = parsed.data.moduleId ?? null;
  let existingCount = targetModuleId
    ? await prisma.question.count({ where: { moduleId: targetModuleId } })
    : 0;

  const created = [];
  for (const item of parsed.data.questions) {
    const modId = item.moduleId !== undefined ? item.moduleId : targetModuleId;
    const order = modId ? (item.orderInModule ?? ++existingCount) : null;

    const q = await prisma.question.create({
      data: {
        moduleId: modId,
        orderInModule: order,
        section: item.section,
        domain: item.domain,
        skill: item.skill.trim(),
        difficulty: item.difficulty,
        questionType: item.questionType,
        passageText: item.passageText ?? null,
        imageUrl: item.imageUrl ?? null,
        promptText: item.promptText,
        optionsJson: item.options ? JSON.stringify(item.options) : null,
        correctAnswer: item.correctAnswer.trim(),
        explanation: item.explanation,
      },
    });
    created.push(q.id);
  }

  return NextResponse.json({ insertedCount: created.length, ids: created }, { status: 201 });
}
