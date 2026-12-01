import { apiSuccess, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import {
  getQuestionCalibration,
  getRealVsEstimateReport,
} from "@/lib/services/admin-analytics.service";

export const GET = withApiHandler("/api/admin/calibration", async (req) => {
  await requireAdmin();
  const { searchParams } = new URL(req.url);
  if (searchParams.get("view") === "real-vs-estimate") {
    const report = await getRealVsEstimateReport();
    return apiSuccess(report);
  }
  const section = searchParams.get("section") ?? "ALL";
  const sortBy = (searchParams.get("sortBy") ?? "hardest") as
    | "hardest"
    | "easiest"
    | "most_answered";
  const minAttempts = Math.max(
    1,
    Number.parseInt(searchParams.get("minAttempts") ?? "1", 10) || 1
  );

  const items = await getQuestionCalibration({ section, sortBy, minAttempts });
  return apiSuccess({ items });
});
