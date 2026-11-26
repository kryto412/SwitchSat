import { z } from "zod";
import { apiSuccess, parseJsonBody, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { validateImportPayload } from "@/lib/services/import.service";

const validateSchema = z.object({
  content: z.string().min(1),
  format: z.enum(["JSON", "CSV"]),
});

export const POST = withApiHandler(
  "/api/admin/import/validate",
  async (req) => {
    await requireAdmin();
    const body = await parseJsonBody(req, validateSchema, 10 * 1024 * 1024);
    const result = await validateImportPayload({
      content: body.content,
      format: body.format,
      maxRows: 2000,
    });

    return apiSuccess({
      format: result.format,
      totalRows: result.totalRows,
      validCount: result.validCount,
      duplicateInFileCount: result.duplicateInFileCount,
      duplicateInDbCount: result.duplicateInDbCount,
      errorCount: result.errorCount,
      errors: result.errors,
      previewSample: result.previewSample,
    });
  }
);
