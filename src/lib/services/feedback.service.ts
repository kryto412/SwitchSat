import { prisma } from "@/lib/prisma";
import type { FeedbackInput, FeedbackStatus } from "@/lib/feedback";

/** Keep only the path (no query string or hash), so no tokens or ids from URLs are stored. */
export function sanitizePagePath(path: string | undefined): string | null {
  if (!path) return null;
  const clean = path.split(/[?#]/)[0];
  return clean.startsWith("/") ? clean.slice(0, 300) : null;
}

export async function createFeedback(
  input: FeedbackInput,
  meta: { userId: string | null; userAgent: string | null }
) {
  return prisma.feedback.create({
    data: {
      kind: input.kind,
      category: input.category,
      message: input.message,
      pagePath: sanitizePagePath(input.pagePath),
      // Signed-in users are already known; only store an email for signed-out reporters.
      contactEmail: meta.userId ? null : input.contactEmail ?? null,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
      userId: meta.userId,
    },
    select: { id: true },
  });
}

export async function listFeedback(opts: {
  page: number;
  limit: number;
  status?: FeedbackStatus;
  kind?: string;
}) {
  const where = {
    ...(opts.status ? { status: opts.status } : {}),
    ...(opts.kind ? { kind: opts.kind } : {}),
  };
  const [items, total, newCount] = await Promise.all([
    prisma.feedback.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * opts.limit,
      take: opts.limit,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.feedback.count({ where }),
    prisma.feedback.count({ where: { status: "NEW" } }),
  ]);
  return {
    items,
    newCount,
    pagination: {
      page: opts.page,
      limit: opts.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / opts.limit)),
    },
  };
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus) {
  return prisma.feedback.update({ where: { id }, data: { status }, select: { id: true, status: true } });
}
