import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const client = new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? [
            { emit: "event", level: "query" },
            { emit: "stdout", level: "error" },
            { emit: "stdout", level: "warn" },
          ]
        : ["error"],
  });

  if (process.env.NODE_ENV === "development") {
    client.$on("query", (e) => {
      if (e.duration >= 150) {
        console.warn(
          JSON.stringify({
            level: "warn",
            type: "slow_query",
            durationMs: e.duration,
            query: e.query.slice(0, 200),
          })
        );
      }
    });
  }

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
