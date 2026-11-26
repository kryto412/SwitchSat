import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { resumeFromBreak } from "@/lib/services/exam.service";

export const POST = withApiHandler<{
  params: Promise<{ attemptId: string }>;
}>(
  "/api/attempts/[attemptId]/resume-from-break",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { attemptId } = await context.params;
    const attempt = await resumeFromBreak(attemptId, apiCtx.userId);
    return apiSuccess({ attempt });
  }
);
