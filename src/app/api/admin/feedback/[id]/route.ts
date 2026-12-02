import { z } from "zod";
import { ApiError, apiSuccess, parseJsonBody, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { FEEDBACK_STATUSES } from "@/lib/feedback";
import { updateFeedbackStatus } from "@/lib/services/feedback.service";

const bodySchema = z.object({ status: z.enum(FEEDBACK_STATUSES) });

export const PATCH = withApiHandler("/api/admin/feedback/[id]", async (req, ctx) => {
  await requireAdmin();
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  if (!id) throw new ApiError("INVALID_PARAMS", "id is required.", 400);

  const { status } = await parseJsonBody(req, bodySchema, 1_000);
  return apiSuccess(await updateFeedbackStatus(id, status));
});
