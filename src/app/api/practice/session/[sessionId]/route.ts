import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { getDrillSessionState } from "@/lib/services/practice.service";

export const GET = withApiHandler<{ params: Promise<{ sessionId: string }> }>(
  "/api/practice/session/[sessionId]",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { sessionId } = await context.params;
    const state = await getDrillSessionState(
      sessionId,
      apiCtx.userId,
      apiCtx.userName
    );
    return apiSuccess(state);
  }
);

const patchSessionSchema = z.object({
  currentIndex: z.number().int().min(0).optional(),
  status: z.enum(["IN_PROGRESS", "COMPLETED"]).optional(),
});

export const PATCH = withApiHandler<{ params: Promise<{ sessionId: string }> }>(
  "/api/practice/session/[sessionId]",
  async (req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { sessionId } = await context.params;
    const body = await parseJsonBody(req, patchSessionSchema);

    const drill = await prisma.practiceDrillSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true },
    });
    if (!drill || drill.userId !== apiCtx.userId) {
      throw new ApiError("NOT_FOUND", "Session not found.", 404);
    }

    const updated = await prisma.practiceDrillSession.update({
      where: { id: sessionId },
      data: {
        ...(body.currentIndex !== undefined
          ? { currentIndex: body.currentIndex }
          : {}),
        ...(body.status !== undefined
          ? {
              status: body.status,
              completedAt: body.status === "COMPLETED" ? new Date() : null,
            }
          : {}),
      },
    });

    return apiSuccess({ session: updated });
  }
);
