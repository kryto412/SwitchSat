import { z } from "zod";
import { apiSuccess, parseJsonBody, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { commitImportPayload } from "@/lib/services/import.service";

const commitSchema = z.object({
  content: z.string().min(1),
  format: z.enum(["JSON", "CSV"]),
  fileName: z.string().min(1).max(200).default("upload"),
  targetStatus: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
});

export const POST = withApiHandler(
  "/api/admin/import/commit",
  async (req) => {
    const admin = await requireAdmin();
    const body = await parseJsonBody(req, commitSchema, 10 * 1024 * 1024);

    const result = await commitImportPayload({
      content: body.content,
      format: body.format,
      fileName: body.fileName,
      targetStatus: body.targetStatus,
      adminId: admin.id,
      maxRows: 2000,
    });

    return apiSuccess(result, 201);
  }
);
