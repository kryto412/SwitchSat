import { apiSuccess, parsePagination, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { listAuditLogs } from "@/lib/services/admin-users.service";

export const GET = withApiHandler("/api/admin/audit-logs", async (req) => {
  await requireAdmin();
  const { searchParams } = new URL(req.url);
  const { page, limit } = parsePagination(req.url, 30, 100);
  const action = searchParams.get("action") ?? undefined;

  const result = await listAuditLogs({ page, limit, action });
  return apiSuccess(result);
});
