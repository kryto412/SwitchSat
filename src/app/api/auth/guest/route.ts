import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";

export const POST = withApiHandler("/api/auth/guest", async (req) => {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rl = await checkRateLimit({
    key: `guest:${ip}`,
    limit: 15,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    throw new ApiError(
      "RATE_LIMITED",
      "Too many guest sessions created. Please sign up for a free account.",
      429
    );
  }

  const token = crypto.randomBytes(8).toString("hex");
  const secret = crypto.randomBytes(24).toString("hex");
  const email = `guest_${token}@guest.switchprep.local`;
  const passwordHash = await bcrypt.hash(secret, 10);

  await prisma.user.create({
    data: {
      name: "Guest Student",
      email,
      passwordHash,
      role: "STUDENT",
      subscriptionTier: "FREE",
      emailVerified: new Date(),
      targetScore: 1400,
    },
  });

  return apiSuccess({ email, secret }, 201);
});
