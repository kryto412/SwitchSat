import "dotenv/config";
import path from "node:path";
import {
  maxMockCount,
  planMocks,
  type Difficulty,
  type PoolQuestion,
  type Section,
} from "../src/lib/mock-builder";
import {
  RW_TIME_LIMIT_SECONDS,
  MATH_TIME_LIMIT_SECONDS,
} from "../src/lib/constants";

export const MOCK_CATEGORY = "SWITCHPREP_REALISTIC";
export const FORM_PREFIX = "SP-MOCK-";
export const DEFAULT_SEED = 20261201;
export const MOCK_CAP = 20;

export type CliArgs = {
  apply: boolean;
  dryRun: boolean;
  rebuild: boolean;
  count: number | null;
  seed: number;
};

export function parseArgs(argv: string[]): CliArgs {
  let apply = false;
  let rebuild = false;
  let count: number | null = null;
  let seed = DEFAULT_SEED;

  const intValue = (flag: string, raw: string | undefined): number => {
    if (raw === undefined || !/^-?\d+$/.test(raw)) {
      throw new Error(`${flag} requires an integer value`);
    }
    return Number(raw);
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") apply = true;
    else if (a === "--dry-run") {
      /* default behaviour; explicit flag accepted */
    } else if (a === "--rebuild") rebuild = true;
    else if (a === "--count") {
      count = intValue("--count", argv[++i]);
      if (count < 0) throw new Error("--count must be >= 0");
    } else if (a === "--seed") seed = intValue("--seed", argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (apply && argv.includes("--dry-run")) {
    throw new Error("--apply and --dry-run cannot be combined");
  }
  return { apply, dryRun: !apply, rebuild, count, seed };
}

/** Next `howMany` formCodes after the highest existing SP-MOCK-NN code. */
export function nextFormCodes(existingCodes: string[], howMany: number): string[] {
  let highest = 0;
  for (const code of existingCodes) {
    const m = /^SP-MOCK-(\d+)$/.exec(code);
    if (m) highest = Math.max(highest, Number(m[1]));
  }
  return Array.from({ length: howMany }, (_, i) => {
    const n = highest + i + 1;
    return `${FORM_PREFIX}${String(n).padStart(2, "0")}`;
  });
}

/** Total mocks wanted: explicit --count, else existing + what the pool allows; capped. */
export function targetMockTotal(
  existing: number,
  maxAdditional: number,
  count: number | null,
  cap = MOCK_CAP
): number {
  const raw = count ?? existing + maxAdditional;
  return Math.min(cap, raw);
}

/**
 * True when an explicit --count asks for more mocks than the pool can supply
 * without eating the Practice reserve (existing + what maxMockCount allows).
 */
export function exceedsReserve(
  existing: number,
  maxAdditional: number,
  count: number | null,
  cap = MOCK_CAP
): boolean {
  if (count === null) return false;
  return Math.min(cap, count) > existing + maxAdditional;
}

function mockNumber(formCode: string): number {
  return Number(formCode.slice(FORM_PREFIX.length));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { prisma } = await import("../src/lib/prisma");

  console.log(
    `Mode: ${args.apply ? "APPLY" : "DRY RUN"}${args.apply && args.rebuild ? " + REBUILD" : ""}, seed ${args.seed}`
  );

  try {
    let existing = await prisma.exam.findMany({
      where: { formCode: { startsWith: FORM_PREFIX } },
      select: { id: true, formCode: true },
    });

    let rebuildIds: string[] = [];
    if (args.rebuild) {
      rebuildIds = existing.map((e) => e.id);
      const attempts = await prisma.testAttempt.count({
        where: { examId: { in: rebuildIds } },
      });
      if (args.apply && attempts > 0) {
        throw new Error(
          `Refusing --rebuild: ${attempts} attempt(s) reference existing ${FORM_PREFIX}* exams`
        );
      }
      console.log(
        `--rebuild: ${rebuildIds.length} existing mock exam(s), ${attempts} attempt(s) reference them` +
          (args.apply ? "" : " (no effect without --apply)")
      );
      if (args.apply) existing = [];
    }

    const questions = await prisma.question.findMany({
      where: { status: "PUBLISHED", correctAnswer: { not: "" } },
      select: {
        id: true,
        section: true,
        domain: true,
        difficulty: true,
        questionType: true,
        moduleId: true,
        _count: { select: { answers: true } },
      },
    });

    // Under --rebuild --apply the old mocks' questions return to the pool.
    let rebuildModuleIds = new Set<string>();
    if (args.apply && args.rebuild && rebuildIds.length > 0) {
      const mods = await prisma.module.findMany({
        where: { examId: { in: rebuildIds } },
        select: { id: true },
      });
      rebuildModuleIds = new Set(mods.map((m) => m.id));
    }
    const isAssigned = (q: { moduleId: string | null }) =>
      q.moduleId != null && !rebuildModuleIds.has(q.moduleId);

    const bucketTotals: Record<string, number> = {};
    const bucketAssigned: Record<string, number> = {};
    const pool: PoolQuestion[] = [];
    for (const q of questions) {
      const key = `${q.section}:${q.difficulty}`;
      bucketTotals[key] = (bucketTotals[key] ?? 0) + 1;
      if (isAssigned(q)) {
        bucketAssigned[key] = (bucketAssigned[key] ?? 0) + 1;
      } else {
        pool.push({
          id: q.id,
          section: q.section as Section,
          domain: q.domain,
          difficulty: q.difficulty as Difficulty,
          questionType: q.questionType as "MCQ" | "SPR",
          answerCount: q._count.answers,
        });
      }
    }

    console.log("\nBucket        total  assigned  pool");
    for (const key of Object.keys(bucketTotals).sort()) {
      const t = bucketTotals[key];
      const a = bucketAssigned[key] ?? 0;
      console.log(
        `${key.padEnd(12)} ${String(t).padStart(6)} ${String(a).padStart(9)} ${String(t - a).padStart(5)}`
      );
    }

    const existingCount = existing.length;
    const maxAdd = maxMockCount(bucketTotals, bucketAssigned, MOCK_CAP);
    const target = targetMockTotal(existingCount, maxAdd, args.count);
    if (exceedsReserve(existingCount, maxAdd, args.count)) {
      console.warn(
        `\nWARNING: --count ${args.count} exceeds existing (${existingCount}) + pool allowance (${maxAdd}) = ${existingCount + maxAdd}. ` +
          "Building that many will consume the questions reserved for Practice and break the Practice reserve rule."
      );
    }
    const toBuild = Math.max(0, target - existingCount);
    console.log(
      `\nExisting ${FORM_PREFIX}* exams: ${existingCount}; pool allows ${maxAdd} more; target total N = ${target}; new mocks to build: ${toBuild}`
    );

    if (toBuild === 0) {
      console.log("0 new mocks to build.");
      return;
    }

    const codes = nextFormCodes(existing.map((e) => e.formCode ?? ""), toBuild);
    const plans = planMocks(pool, toBuild, args.seed);

    console.log("\nPer-mock summary:");
    plans.forEach((modules, i) => {
      const total = modules.reduce((s, m) => s + m.questionIds.length, 0);
      const sizes = modules
        .map((m) => `${m.section}${m.moduleNumber}${m.tier[0]}:${m.questionIds.length}`)
        .join(" ");
      console.log(`  ${codes[i]}  ${total} questions  [${sizes}]`);
    });

    if (!args.apply) {
      console.log("\nDry run: nothing written. Use --apply to create these mocks.");
      return;
    }

    if (args.rebuild && rebuildIds.length > 0) {
      const del = await prisma.exam.deleteMany({ where: { id: { in: rebuildIds } } });
      console.log(`Deleted ${del.count} existing mock exam(s).`);
    }

    for (let i = 0; i < plans.length; i++) {
      const formCode = codes[i];
      const number = mockNumber(formCode);
      await prisma.$transaction(
        async (tx) => {
          const exam = await tx.exam.create({
            data: {
              category: MOCK_CATEGORY,
              formCode,
              title: `SwitchPrep Realistic Mock ${number}`,
              description: "Full-length adaptive mock built from the SwitchPrep question bank.",
              sourceLabel: "SwitchPrep Realistic",
              isPublished: true,
              orderIndex: number,
            },
          });
          for (const m of plans[i]) {
            const mod = await tx.module.create({
              data: {
                examId: exam.id,
                section: m.section,
                moduleNumber: m.moduleNumber,
                difficultyTier: m.tier,
                timeLimitSeconds:
                  m.section === "RW" ? RW_TIME_LIMIT_SECONDS : MATH_TIME_LIMIT_SECONDS,
              },
            });
            const assigned = await tx.question.updateMany({
              where: { id: { in: m.questionIds }, moduleId: null },
              data: { moduleId: mod.id },
            });
            if (assigned.count !== m.questionIds.length) {
              throw new Error(
                `${formCode} ${m.section} module ${m.moduleNumber}: assigned ${assigned.count} of ${m.questionIds.length} questions (some already belong to a module); rolling back this mock`
              );
            }
            for (let k = 0; k < m.questionIds.length; k++) {
              await tx.question.update({
                where: { id: m.questionIds[k] },
                data: { orderInModule: k + 1 },
              });
            }
          }
        },
        { timeout: 120_000, maxWait: 30_000 }
      );
      console.log(`Created ${formCode}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

const invokedDirectly = /build-realistic-mocks\.[cm]?[jt]s$/.test(
  path.basename(process.argv[1] ?? "")
);
if (invokedDirectly) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
