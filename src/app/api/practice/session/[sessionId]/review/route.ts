import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { getDrillReview } from "@/lib/services/practice.service";

export const GET = withApiHandler<{ params: Promise<{ sessionId: string }> }>(
  "/api/practice/session/[sessionId]/review",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { sessionId } = await context.params;
    const review = await getDrillReview(sessionId, apiCtx.userId);
    return apiSuccess(review);
  }
);
