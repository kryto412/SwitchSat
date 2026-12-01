import type { Prisma } from "@prisma/client";

/**
 * Questions that belong to an exam module (moduleId set) are reserved for
 * that exam. Practice drills and dynamic Module 2 pools only draw from
 * published questions that are not attached to any module.
 */
export const UNRESERVED_QUESTION_WHERE = {
  status: "PUBLISHED",
  moduleId: null,
} as const;

export function unreservedWhere(
  extra: Prisma.QuestionWhereInput
): Prisma.QuestionWhereInput {
  return { ...extra, ...UNRESERVED_QUESTION_WHERE };
}
