import {
  ApiError,
  apiSuccess,
  parsePagination,
  withApiHandler,
} from "@/lib/api-utils";
import { getMistakes } from "@/lib/services/analytics.service";

export const GET = withApiHandler("/api/mistakes", async (req, _ctx, apiCtx) => {
  if (!apiCtx.userId) {
    throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
  }
  const pagination = parsePagination(req.url, 50, 100);
  const result = await getMistakes(apiCtx.userId, pagination);
  return apiSuccess(result);
});
