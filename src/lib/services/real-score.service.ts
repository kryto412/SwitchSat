import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { isGuestEmail, type RealScoreInput } from "@/lib/estimate";

// isGuestEmail lives in the pure estimate module so tests can import it without Prisma.
export { isGuestEmail };

export async function listRealScores(userId: string) {
  return prisma.realSatScore.findMany({
    where: { userId },
    orderBy: { testDate: "desc" },
    select: {
      id: true,
      testDate: true,
      totalScore: true,
      rwScore: true,
      mathScore: true,
      createdAt: true,
    },
  });
}

export async function createRealScore(
  user: { id: string; email: string | null | undefined },
  input: RealScoreInput
) {
  if (isGuestEmail(user.email)) {
    throw new ApiError(
      "GUEST_FORBIDDEN",
      "Create a free account to save your real SAT score.",
      403
    );
  }
  return prisma.realSatScore.create({
    data: {
      userId: user.id,
      testDate: new Date(`${input.testDate}T00:00:00Z`),
      totalScore: input.totalScore,
      rwScore: input.rwScore,
      mathScore: input.mathScore,
    },
  });
}
