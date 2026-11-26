import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { getAttemptState } from "@/lib/services/exam.service";

export const GET = withApiHandler<{ params: Promise<{ attemptId: string }> }>(
  "/api/attempts/[attemptId]",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { attemptId } = await context.params;
    const state = await getAttemptState(attemptId, apiCtx.userId, apiCtx.userRole);
    return apiSuccess(state);
  }
);

const patchAttemptSchema = z.object({
  stageTimeRemainingSec: z.number().int().min(0).max(3600).optional(),
  examMode: z.enum(["STRICT", "FLEXIBLE"]).optional(),
});

export const PATCH = withApiHandler<{ params: Promise<{ attemptId: string }> }>(
  "/api/attempts/[attemptId]",
  async (req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { attemptId } = await context.params;
    const body = await parseJsonBody(req, patchAttemptSchema);

    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      select: { id: true, userId: true },
    });
    if (!attempt || attempt.userId !== apiCtx.userId) {
      throw new ApiError("NOT_FOUND", "Attempt not found.", 404);
    }

    const updateData: Record<string, unknown> = {};
    if (body.stageTimeRemainingSec !== undefined) {
      updateData.stageTimeRemainingSec = body.stageTimeRemainingSec;
      updateData.stageStartedAt = new Date();
    }
    if (body.examMode !== undefined) {
      updateData.examMode = body.examMode;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.testAttempt.update({
        where: { id: attemptId },
        data: updateData,
      });
    }

    return apiSuccess({ ok: true });
  }
);
