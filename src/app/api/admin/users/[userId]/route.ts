import { z } from "zod";
import {
  ApiError,
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { updateAdminUser } from "@/lib/services/admin-users.service";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SET_PRO_OVERRIDE"),
    days: z.number().int().min(0).max(3650),
  }),
  z.object({ action: z.literal("VERIFY_EMAIL") }),
  z.object({ action: z.literal("RESET_QUOTA") }),
  z.object({
    action: z.literal("SET_ROLE"),
    role: z.enum(["STUDENT", "ADMIN"]),
  }),
  z.object({
    action: z.literal("BAN"),
    reason: z.string().max(300).optional(),
  }),
  z.object({ action: z.literal("UNBAN") }),
]);

export const PATCH = withApiHandler(
  "/api/admin/users/[userId]",
  async (req, ctx) => {
    const admin = await requireAdmin();
    const { userId } = await (ctx as { params: Promise<{ userId: string }> }).params;
    if (!userId) {
      throw new ApiError("INVALID_PARAMS", "userId is required.", 400);
    }

    const input = await parseJsonBody(req, actionSchema);
    const user = await updateAdminUser({
      adminId: admin.id,
      targetUserId: userId,
      input,
    });

    return apiSuccess({ user });
  }
);
