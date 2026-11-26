import { z } from "zod";
import {
  apiSuccess,
  parseJsonBody,
  withApiHandler,
} from "@/lib/api-utils";
import { requireVerifiedAuth } from "@/lib/auth-guards";
import { createOrResumeAttempt } from "@/lib/services/exam.service";

const createAttemptSchema = z.object({
  examId: z.string().min(1),
  forceNew: z.boolean().optional(),
});

export const POST = withApiHandler("/api/attempts", async (req) => {
  const user = await requireVerifiedAuth();
  const { examId, forceNew } = await parseJsonBody(req, createAttemptSchema);
  const { attempt, created } = await createOrResumeAttempt(
    user.id,
    user.role,
    examId,
    forceNew
  );
  return apiSuccess({ attempt }, created ? 201 : 200);
});
