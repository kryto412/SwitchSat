import { apiSuccess, parseJsonBody, withApiHandler } from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guards";
import { realScoreSchema } from "@/lib/estimate";
import { createRealScore, listRealScores } from "@/lib/services/real-score.service";

export const GET = withApiHandler("/api/real-scores", async () => {
  const user = await requireAuth();
  const items = await listRealScores(user.id);
  return apiSuccess({ items });
});

export const POST = withApiHandler("/api/real-scores", async (req) => {
  const user = await requireAuth();
  const input = await parseJsonBody(req, realScoreSchema);
  const item = await createRealScore(user, input);
  return apiSuccess({ item }, 201);
});
