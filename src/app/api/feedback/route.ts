import { ApiError, apiSuccess, parseJsonBody, withApiHandler } from "@/lib/api-utils";
import { feedbackInputSchema } from "@/lib/feedback";
import { checkRateLimit } from "@/lib/rate-limit";
import { createFeedback } from "@/lib/services/feedback.service";

// Anyone can send a report (signed in or not); limited per user or IP to stop spam.
export const POST = withApiHandler("/api/feedback", async (req, _ctx, apiCtx) => {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await checkRateLimit({
    key: `feedback:${apiCtx.userId ?? ip}`,
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    throw new ApiError(
      "RATE_LIMITED",
      "You've sent several reports in a row. Please try again in a few minutes.",
      429
    );
  }

  const input = await parseJsonBody(req, feedbackInputSchema, 16_000);
  const saved = await createFeedback(input, {
    userId: apiCtx.userId,
    userAgent: req.headers.get("user-agent"),
  });
  return apiSuccess({ id: saved.id }, 201);
});
