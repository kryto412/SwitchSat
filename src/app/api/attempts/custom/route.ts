import { z } from "zod";
import {
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guards";
import { ALL_DOMAINS } from "@/lib/constants";
import { CUSTOM_LENGTHS, CUSTOM_LEVELS, CUSTOM_SECTIONS, CUSTOM_TIMINGS } from "@/lib/custom-mock";
import { startCustomMock } from "@/lib/services/custom-mock.service";

const customMockSchema = z.object({
  level: z.enum(CUSTOM_LEVELS),
  examMode: z.enum(["STRICT", "FLEXIBLE"]).default("STRICT"),
  section: z.enum(CUSTOM_SECTIONS).default("BOTH"),
  length: z.enum(CUSTOM_LENGTHS).default("FULL"),
  timing: z.enum(CUSTOM_TIMINGS).default("STANDARD"),
  domains: z.array(z.enum(ALL_DOMAINS)).max(ALL_DOMAINS.length).default([]),
});

export const POST = withApiHandler("/api/attempts/custom", async (req) => {
  const user = await requireAuth();
  const input = await parseJsonBody(req, customMockSchema);
  const attempt = await startCustomMock(user.id, input);
  return apiSuccess({ attempt }, 201);
});
