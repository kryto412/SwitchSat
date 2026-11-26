import { apiSuccess, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { listImportJobs } from "@/lib/services/import.service";

export const GET = withApiHandler("/api/admin/import/jobs", async () => {
  await requireAdmin();
  const jobs = await listImportJobs(30);
  return apiSuccess({ jobs });
});
