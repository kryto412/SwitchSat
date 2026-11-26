import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { saveDrillAnswer } from "@/lib/services/practice.service";

const answerSchema = z.object({
  questionId: z.string().min(1),
  selectedAnswer: z.string().nullable().optional(),
  eliminatedOptionsJson: z.string().optional(),
  highlightsJson: z.string().optional(),
  isFlagged: z.boolean().optional(),
  timeSpentSeconds: z.number().int().min(0).optional(),
});

const handleSave = withApiHandler<{ params: Promise<{ sessionId: string }> }>(
  "/api/practice/session/[sessionId]/answer",
  async (req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { sessionId } = await context.params;
    const body = await parseJsonBody(req, answerSchema);
    const result = await saveDrillAnswer(sessionId, apiCtx.userId, body);
    return apiSuccess(result);
  }
);

export const PUT = handleSave;
export const PATCH = handleSave;
