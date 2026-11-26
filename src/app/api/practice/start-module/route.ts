import { z } from "zod";
import {
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireVerifiedAuth } from "@/lib/auth-guards";
import { startSingleModule } from "@/lib/services/practice.service";

const startModuleSchema = z.object({
  section: z.enum(["RW", "MATH"]),
  tier: z.enum(["BASE", "EASY", "HARD"]),
  examMode: z.enum(["STRICT", "FLEXIBLE"]).default("STRICT"),
});

export const POST = withApiHandler(
  "/api/practice/start-module",
  async (req) => {
    const user = await requireVerifiedAuth();
    const input = await parseJsonBody(req, startModuleSchema);
    const attempt = await startSingleModule(user.id, input);
    return apiSuccess({ attemptId: attempt.id }, 201);
  }
);
