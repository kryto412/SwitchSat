import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { getAttemptResults } from "@/lib/services/analytics.service";

export const GET = withApiHandler<{ params: Promise<{ attemptId: string }> }>(
  "/api/results/[attemptId]",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { attemptId } = await context.params;
    const attempt = await getAttemptResults(
      attemptId,
      apiCtx.userId,
      apiCtx.userRole
    );
    return apiSuccess({ attempt });
  }
);
