import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { attemptId } = await context.params;
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, userId: true, examMode: true, status: true },
  });

  if (!attempt || attempt.userId !== session.user.id) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  if (attempt.status !== "IN_PROGRESS" || attempt.examMode !== "STRICT") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const updated = await prisma.testAttempt.update({
    where: { id: attemptId },
    data: { focusLossCount: { increment: 1 } },
    select: { focusLossCount: true },
  });

  return NextResponse.json({ focusLossCount: updated.focusLossCount });
}
