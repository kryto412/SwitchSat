import { apiSuccess, parsePagination, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { listAdminUsers } from "@/lib/services/admin-users.service";

export const GET = withApiHandler("/api/admin/users", async (req) => {
  await requireAdmin();
  const { searchParams } = new URL(req.url);
  const { page, limit } = parsePagination(req.url, 25, 100);

  const result = await listAdminUsers({
    search: searchParams.get("search") ?? undefined,
    role: searchParams.get("role") ?? undefined,
    tier: searchParams.get("tier") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    page,
    limit,
  });

  return apiSuccess(result);
});
