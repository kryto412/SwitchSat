import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { startPracticeDrill } from "@/lib/services/practice.service";

const startDrillSchema = z.object({
  section: z.enum(["RW", "MATH"]),
  domains: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  difficulties: z.array(z.enum(["EASY", "MEDIUM", "HARD"])).min(1),
  count: z.number().int().min(1).max(50),
  isTimed: z.boolean().default(false),
  filterMode: z.enum(["unseen", "all", "mistakes"]).default("unseen"),
});

export const POST = withApiHandler(
  "/api/practice/start-drill",
  async (req, _ctx, apiCtx) => {
    if (!apiCtx.userId) {
      throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const input = await parseJsonBody(req, startDrillSchema);
    const drillSession = await startPracticeDrill(apiCtx.userId, input);
    return apiSuccess({ sessionId: drillSession.id }, 201);
  }
);
