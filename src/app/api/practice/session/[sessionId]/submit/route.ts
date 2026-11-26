import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { submitDrillSession } from "@/lib/services/practice.service";

export const POST = withApiHandler<{ params: Promise<{ sessionId: string }> }>(
  "/api/practice/session/[sessionId]/submit",
  async (_req, context, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const { sessionId } = await context.params;
    const result = await submitDrillSession(sessionId, apiCtx.userId);
    return apiSuccess(result);
  }
);
