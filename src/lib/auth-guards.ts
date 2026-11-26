import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { isLocalDeviceRequest } from "@/lib/device-guard";

export interface GuardedUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  subscriptionTier: string;
  proOverrideUntil: Date | null;
  emailVerified: Date | null;
  isBanned: boolean;
}

export async function requireAuth(): Promise<GuardedUser> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new ApiError("UNAUTHORIZED", "Authentication required.", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      subscriptionTier: true,
      proOverrideUntil: true,
      emailVerified: true,
      isBanned: true,
    },
  });

  if (!user) {
    throw new ApiError("UNAUTHORIZED", "User account no longer exists.", 401);
  }

  if (user.isBanned) {
    throw new ApiError(
      "ACCOUNT_SUSPENDED",
      "Your account has been suspended. Contact support for assistance.",
      403
    );
  }

  return user;
}

export async function requireVerifiedAuth(): Promise<GuardedUser> {
  const user = await requireAuth();
  if (!user.emailVerified) {
    throw new ApiError(
      "EMAIL_NOT_VERIFIED",
      "Please verify your email address before starting mock exams or modules.",
      403
    );
  }
  return user;
}

export async function requireAdmin(): Promise<GuardedUser> {
  const reqHeaders = await headers();
  if (!isLocalDeviceRequest(reqHeaders)) {
    throw new ApiError(
      "ADMIN_LOCAL_ONLY",
      "Admin access is restricted to the host server device.",
      403
    );
  }
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "Administrator privileges required.", 403);
  }
  return user;
}
