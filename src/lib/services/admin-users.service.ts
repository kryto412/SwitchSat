import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";

export async function listAdminUsers(params: {
  search?: string;
  role?: string;
  tier?: string;
  status?: string;
  page: number;
  limit: number;
}) {
  const where: Record<string, unknown> = {};
  const now = new Date();

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { email: { contains: q } },
      { name: { contains: q } },
    ];
  }
  if (params.role && params.role !== "ALL") {
    where.role = params.role;
  }
  if (params.tier === "PRO") {
    where.OR = [
      { subscriptionTier: "PRO" },
      { proOverrideUntil: { gt: now } },
    ];
  } else if (params.tier === "FREE") {
    where.subscriptionTier = "FREE";
  }
  if (params.status === "BANNED") {
    where.isBanned = true;
  } else if (params.status === "UNVERIFIED") {
    where.emailVerified = null;
  } else if (params.status === "VERIFIED") {
    where.emailVerified = { not: null };
  }

  const skip = (params.page - 1) * params.limit;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: params.limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        subscriptionTier: true,
        proOverrideUntil: true,
        emailVerified: true,
        isBanned: true,
        bannedReason: true,
        createdAt: true,
        _count: {
          select: {
            attempts: true,
            drillSessions: true,
            answers: true,
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export type AdminUserAction =
  | { action: "SET_PRO_OVERRIDE"; days: number }
  | { action: "VERIFY_EMAIL" }
  | { action: "RESET_QUOTA" }
  | { action: "SET_ROLE"; role: "STUDENT" | "ADMIN" }
  | { action: "BAN"; reason?: string }
  | { action: "UNBAN" };

export async function updateAdminUser(params: {
  adminId: string;
  targetUserId: string;
  input: AdminUserAction;
}) {
  const target = await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true, email: true, role: true, isBanned: true },
  });
  if (!target) {
    throw new ApiError("NOT_FOUND", "User not found.", 404);
  }

  const { adminId, targetUserId, input } = params;

  if (input.action === "BAN" && adminId === targetUserId) {
    throw new ApiError(
      "CANNOT_SELF_BAN",
      "You cannot suspend your own administrator account.",
      400
    );
  }
  if (
    input.action === "SET_ROLE" &&
    adminId === targetUserId &&
    input.role !== "ADMIN"
  ) {
    throw new ApiError(
      "CANNOT_SELF_DEMOTE",
      "You cannot demote your own administrator role.",
      400
    );
  }

  let data: Record<string, unknown> = {};
  if (input.action === "SET_PRO_OVERRIDE") {
    data = {
      proOverrideUntil:
        input.days > 0
          ? new Date(Date.now() + input.days * 24 * 60 * 60 * 1000)
          : null,
    };
  } else if (input.action === "VERIFY_EMAIL") {
    data = { emailVerified: new Date() };
  } else if (input.action === "RESET_QUOTA") {
    await prisma.rateLimitBucket.deleteMany({
      where: { key: { contains: targetUserId } },
    });
  } else if (input.action === "SET_ROLE") {
    data = { role: input.role };
  } else if (input.action === "BAN") {
    data = {
      isBanned: true,
      bannedReason: input.reason?.trim() || "Suspended by administrator",
    };
  } else if (input.action === "UNBAN") {
    data = { isBanned: false, bannedReason: null };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: targetUserId },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        subscriptionTier: true,
        proOverrideUntil: true,
        emailVerified: true,
        isBanned: true,
        bannedReason: true,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        actorId: adminId,
        action: `USER_${input.action}`,
        targetType: "User",
        targetId: targetUserId,
        metadataJson: JSON.stringify({ targetEmail: target.email, ...input }),
      },
    });

    return user;
  });

  return updated;
}

export async function listAuditLogs(params: {
  page: number;
  limit: number;
  action?: string;
}) {
  const where: Record<string, unknown> = {};
  if (params.action && params.action !== "ALL") {
    where.action = params.action;
  }

  const skip = (params.page - 1) * params.limit;
  const [logs, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      where,
      skip,
      take: params.limit,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.adminAuditLog.count({ where }),
  ]);

  return {
    logs,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}
