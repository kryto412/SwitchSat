import { apiSuccess, parsePagination, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback";
import { listFeedback } from "@/lib/services/feedback.service";

export const GET = withApiHandler("/api/admin/feedback", async (req) => {
  await requireAdmin();
  const { searchParams } = new URL(req.url);
  const { page, limit } = parsePagination(req.url, 30, 100);
  const status = searchParams.get("status");
  const kind = searchParams.get("kind");

  const result = await listFeedback({
    page,
    limit,
    status: FEEDBACK_STATUSES.includes(status as FeedbackStatus) ? (status as FeedbackStatus) : undefined,
    kind: FEEDBACK_KINDS.includes(kind as never) ? (kind as string) : undefined,
  });
  return apiSuccess(result);
});
