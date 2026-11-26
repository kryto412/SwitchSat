import { prisma } from "@/lib/prisma";

export interface RateLimitConfig {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

async function checkUpstashRedis(
  cfg: RateLimitConfig
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const incrRes = await fetch(`${url}/incr/${encodeURIComponent(cfg.key)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const incrData = (await incrRes.json()) as { result?: number };
    const count = incrData.result ?? 1;

    if (count === 1) {
      await fetch(
        `${url}/pexpire/${encodeURIComponent(cfg.key)}/${cfg.windowMs}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    }

    return {
      allowed: count <= cfg.limit,
      remaining: Math.max(0, cfg.limit - count),
      resetAt: new Date(Date.now() + cfg.windowMs),
    };
  } catch {
    return null;
  }
}

async function checkDatabaseBucket(
  cfg: RateLimitConfig
): Promise<RateLimitResult> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + cfg.windowMs);

  const existing = await prisma.rateLimitBucket.findUnique({
    where: { key: cfg.key },
  });

  if (!existing || existing.resetAt <= now) {
    const bucket = await prisma.rateLimitBucket.upsert({
      where: { key: cfg.key },
      update: { count: 1, resetAt: nextReset },
      create: { key: cfg.key, count: 1, resetAt: nextReset },
    });
    return {
      allowed: true,
      remaining: Math.max(0, cfg.limit - 1),
      resetAt: bucket.resetAt,
    };
  }

  const updated = await prisma.rateLimitBucket.update({
    where: { key: cfg.key },
    data: { count: { increment: 1 } },
  });

  return {
    allowed: updated.count <= cfg.limit,
    remaining: Math.max(0, cfg.limit - updated.count),
    resetAt: updated.resetAt,
  };
}

export async function checkRateLimit(
  cfg: RateLimitConfig
): Promise<RateLimitResult> {
  // 1. Upstash Redis if configured
  const redisResult = await checkUpstashRedis(cfg);
  if (redisResult) return redisResult;

  // 2. Database-backed bucket if RATE_LIMIT_STORE=db
  if (process.env.RATE_LIMIT_STORE === "db") {
    return checkDatabaseBucket(cfg);
  }

  // 3. Fast in-memory limiter for local dev
  const now = Date.now();
  const existing = memoryBuckets.get(cfg.key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + cfg.windowMs;
    memoryBuckets.set(cfg.key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(0, cfg.limit - 1),
      resetAt: new Date(resetAt),
    };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= cfg.limit,
    remaining: Math.max(0, cfg.limit - existing.count),
    resetAt: new Date(existing.resetAt),
  };
}
