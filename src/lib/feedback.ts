import { z } from "zod";

/** Shared between the report form (client) and the API (server). */
export const FEEDBACK_KINDS = ["PROBLEM", "IDEA"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_CATEGORIES: Record<FeedbackKind, { value: string; label: string }[]> = {
  PROBLEM: [
    { value: "answer", label: "Wrong answer or explanation" },
    { value: "question", label: "Question text, image or graph" },
    { value: "scoring", label: "Timer or scoring" },
    { value: "tools", label: "Calculator, highlighter or other tools" },
    { value: "loading", label: "Page won't load or is slow" },
    { value: "account", label: "Sign-in or account" },
    { value: "other", label: "Something else" },
  ],
  IDEA: [
    { value: "feature", label: "A new feature" },
    { value: "content", label: "More or better practice questions" },
    { value: "design", label: "Design and ease of use" },
    { value: "other", label: "Something else" },
  ],
};

export const FEEDBACK_STATUSES = ["NEW", "REVIEWED", "DONE"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 2000;

export const feedbackInputSchema = z
  .object({
    kind: z.enum(FEEDBACK_KINDS),
    category: z.string().min(1).max(32),
    message: z
      .string()
      .trim()
      .min(MESSAGE_MIN, `Please write at least ${MESSAGE_MIN} characters.`)
      .max(MESSAGE_MAX, `Please keep it under ${MESSAGE_MAX} characters.`),
    pagePath: z.string().max(300).optional(),
    contactEmail: z
      .string()
      .trim()
      .email("That email doesn't look right.")
      .max(254)
      .optional()
      .or(z.literal("").transform(() => undefined)),
  })
  .refine(
    (v) => FEEDBACK_CATEGORIES[v.kind].some((c) => c.value === v.category),
    { message: "Choose a category from the list.", path: ["category"] }
  );

export type FeedbackInput = z.infer<typeof feedbackInputSchema>;

export function categoryLabel(kind: string, category: string): string {
  const list = FEEDBACK_CATEGORIES[kind as FeedbackKind] ?? [];
  return list.find((c) => c.value === category)?.label ?? category;
}
