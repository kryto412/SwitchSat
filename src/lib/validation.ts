import { z } from "zod";
import { ALL_DOMAINS } from "./constants";

export const questionInputSchema = z.object({
  moduleId: z.string().nullable().optional(),
  orderInModule: z.number().int().min(1).nullable().optional(),
  section: z.enum(["RW", "MATH"]),
  domain: z.enum(ALL_DOMAINS),
  skill: z.string().min(2).max(120),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  questionType: z.enum(["MCQ", "SPR"]),
  passageText: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  promptText: z.string().min(3),
  options: z
    .array(
      z.object({
        label: z.enum(["A", "B", "C", "D"]),
        text: z.string().min(1),
      })
    )
    .optional(),
  correctAnswer: z.string().min(1),
  explanation: z.string().min(3),
});
