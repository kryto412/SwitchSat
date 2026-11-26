import { apiSuccess, parsePagination, withApiHandler } from "@/lib/api-utils";
import { requireAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const GET = withApiHandler("/api/admin/attempts", async (req) => {
  await requireAdmin();
  const { page, limit, skip } = parsePagination(req.url, 25, 100);

  const where = { status: "COMPLETED" };

  const [attempts, total] = await Promise.all([
    prisma.testAttempt.findMany({
      where,
      skip,
      take: limit,
      orderBy: { completedAt: "desc" },
      select: {
        id: true,
        startedAt: true,
        completedAt: true,
        rwScore: true,
        mathScore: true,
        totalScore: true,
        user: { select: { email: true, name: true } },
        exam: { select: { title: true } },
      },
    }),
    prisma.testAttempt.count({ where }),
  ]);

  const rows = attempts.map((a) => ({
    id: a.id,
    examTitle: a.exam?.title ?? "Custom Module",
    userEmail: a.user.email,
    userName: a.user.name,
    rwScore: a.rwScore,
    mathScore: a.mathScore,
    totalScore: a.totalScore,
    startedAt: a.startedAt,
    completedAt: a.completedAt,
    durationSeconds:
      a.completedAt && a.startedAt
        ? Math.max(
            0,
            Math.round((a.completedAt.getTime() - a.startedAt.getTime()) / 1000)
          )
        : null,
  }));

  return apiSuccess({
    attempts: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
