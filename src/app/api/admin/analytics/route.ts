import { apiSuccess, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { getAdminAnalyticsOverview } from "@/lib/services/admin-analytics.service";

export const GET = withApiHandler("/api/admin/analytics", async () => {
  await requireAdmin();
  const data = await getAdminAnalyticsOverview();
  return apiSuccess(data);
});
