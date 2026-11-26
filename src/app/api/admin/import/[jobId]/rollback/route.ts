import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { rollbackImportJob } from "@/lib/services/import.service";

export const POST = withApiHandler(
  "/api/admin/import/[jobId]/rollback",
  async (_req, ctx) => {
    const admin = await requireAdmin();
    const { jobId } = await (ctx as { params: Promise<{ jobId: string }> }).params;
    if (!jobId) {
      throw new ApiError("INVALID_PARAMS", "jobId is required.", 400);
    }

    const result = await rollbackImportJob(jobId, admin.id);
    return apiSuccess(result);
  }
);
