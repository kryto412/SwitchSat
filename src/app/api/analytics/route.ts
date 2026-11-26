import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { getStudentAnalytics } from "@/lib/services/analytics.service";

export const GET = withApiHandler("/api/analytics", async (_req, _ctx, apiCtx) => {
  if (!apiCtx.userId) {
    throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
  }
  const analytics = await getStudentAnalytics(apiCtx.userId);
  return apiSuccess(analytics);
});
