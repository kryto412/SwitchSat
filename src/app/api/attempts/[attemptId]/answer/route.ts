import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { saveAttemptAnswer } from "@/lib/services/exam.service";

const answerSchema = z.object({
  questionId: z.string().min(1),
  selectedAnswer: z.string().nullable().optional(),
  eliminatedOptionsJson: z.string().optional(),
  highlightsJson: z.string().optional(),
  isFlagged: z.boolean().optional(),
  timeSpentSeconds: z.number().int().min(0).optional(),
  stageTimeRemainingSec: z.number().int().min(0).max(3600).optional(),
});

const handleSaveAnswer = withApiHandler<{
  params: Promise<{ attemptId: string }>;
}>("/api/attempts/[attemptId]/answer", async (req, context, apiCtx) => {
  if (!apiCtx.userId) {
    throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
  }
  const { attemptId } = await context.params;
  const body = await parseJsonBody(req, answerSchema);
  const saved = await saveAttemptAnswer(attemptId, apiCtx.userId, body);
  return apiSuccess({ answer: saved });
});

export const PUT = handleSaveAnswer;
export const PATCH = handleSaveAnswer;
