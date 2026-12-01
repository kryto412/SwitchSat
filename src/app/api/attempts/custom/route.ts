import { z } from "zod";
import {
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guards";
import { CUSTOM_LEVELS } from "@/lib/custom-mock";
import { startCustomMock } from "@/lib/services/custom-mock.service";

const customMockSchema = z.object({
  level: z.enum(CUSTOM_LEVELS),
  examMode: z.enum(["STRICT", "FLEXIBLE"]).default("STRICT"),
});

export const POST = withApiHandler("/api/attempts/custom", async (req) => {
  const user = await requireAuth();
  const { level, examMode } = await parseJsonBody(req, customMockSchema);
  const attempt = await startCustomMock(user.id, { level, examMode });
  return apiSuccess({ attempt }, 201);
});
