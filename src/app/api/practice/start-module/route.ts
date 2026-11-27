import { z } from "zod";
import {
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireVerifiedAuth } from "@/lib/auth-guards";
import { startModulePractice } from "@/lib/services/practice.service";

const startModuleSchema = z.object({
  format: z.enum(["FULL_SECTION", "SINGLE_MODULE"]).default("FULL_SECTION"),
  section: z.enum(["RW", "MATH"]),
  tier: z.enum(["BASE", "EASY", "HARD"]).optional(),
  difficulty: z.enum(["BASE", "EASY", "HARD"]).optional(),
  examMode: z.enum(["STRICT", "FLEXIBLE"]).default("STRICT"),
});

export const POST = withApiHandler(
  "/api/practice/start-module",
  async (req) => {
    const user = await requireVerifiedAuth();
    const input = await parseJsonBody(req, startModuleSchema);
    const chosenTier = input.difficulty ?? input.tier ?? "BASE";
    const attempt = await startModulePractice(user.id, {
      format: input.format,
      section: input.section,
      difficulty: chosenTier,
      examMode: input.examMode,
    });
    return apiSuccess({ attemptId: attempt.id }, 201);
  }
);
