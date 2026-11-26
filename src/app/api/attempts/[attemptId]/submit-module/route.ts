import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import type { AttemptStage } from "@/lib/constants";
import { submitAttemptStage } from "@/lib/services/exam.service";

const submitSchema = z
  .object({
    expectedStage: z
      .enum(["RW_M1", "RW_M2", "BREAK", "MATH_M1", "MATH_M2", "DONE"])
      .optional(),
  })
  .optional();

export const POST = withApiHandler<{
  params: Promise<{ attemptId: string }>;
}>(
  "/api/attempts/[attemptId]/submit-module",
  async (req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { attemptId } = await context.params;
    const body = await parseJsonBody(req, submitSchema).catch(() => undefined);
    const result = await submitAttemptStage(
      attemptId,
      apiCtx.userId,
      body?.expectedStage as AttemptStage | undefined
    );
    return apiSuccess(result);
  }
);
