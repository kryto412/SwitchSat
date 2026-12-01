import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { decideScoreKind } from "../src/lib/score-kind";
import { SCORE_CURVE_VERSION } from "../src/lib/score-curves";
import {
  gatherSections,
  recomputeAttemptScores,
  referencedQuestionIds,
  type AttemptIdFields,
} from "../src/lib/rescore";

export function parseArgs(argv: string[]): { apply: boolean } {
  let apply = false;
  for (const a of argv) {
    if (a === "--apply") apply = true;
    else if (a === "--dry-run") {
      /* default behaviour; explicit flag accepted */
    } else throw new Error(`Unknown argument: ${a}`);
  }
  if (apply && argv.includes("--dry-run")) {
    throw new Error("--apply and --dry-run cannot be combined");
  }
  return { apply };
}

const QUESTION_SELECT = {
  id: true,
  questionType: true,
  correctAnswer: true,
  difficulty: true,
} as const;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { prisma } = await import("../src/lib/prisma");
  console.log(`Mode: ${args.apply ? "APPLY" : "DRY RUN"}`);

  try {
    // Cheap probe: do the new columns exist in the database yet?
    // Only a missing-column error counts as "missing"; connection errors are
    // retried once (cold Neon pooler) and then rethrown.
    let newColumns = true;
    for (let attempt = 0; ; attempt++) {
      try {
        await prisma.testAttempt.findFirst({ select: { scoreKind: true } });
        break;
      } catch (e) {
        const err = e as { code?: string; message?: string };
        if (err.code === "P2022" || /does not exist/i.test(err.message ?? "")) {
          newColumns = false;
          break;
        }
        if (attempt >= 1) throw e;
      }
    }
    if (args.apply && !newColumns) {
      throw new Error(
        "Refusing --apply: columns scoreKind/scoreCurveVersion are missing in the database. Push the schema first."
      );
    }
    if (!newColumns) {
      console.log(
        "Note: new columns not present in DB; reading pre-existing columns only (Module 1 id lists treated as null)."
      );
    }

    const attempts = await prisma.testAttempt.findMany({
      where: { status: "COMPLETED" },
      orderBy: { completedAt: "asc" },
      select: {
        id: true,
        userId: true,
        examId: true,
        attemptType: true,
        singleModuleSection: true,
        singleModuleTier: true,
        customQuestionIdsJson: true,
        rwModule2Tier: true,
        mathModule2Tier: true,
        rwModule2QuestionIdsJson: true,
        mathModule2QuestionIdsJson: true,
        module2Mode: true,
        examMode: true,
        rwScore: true,
        mathScore: true,
        totalScore: true,
        ...(newColumns
          ? {
              rwModule1QuestionIdsJson: true,
              mathModule1QuestionIdsJson: true,
              scoreKind: true,
              scoreCurveVersion: true,
            }
          : {}),
        exam: {
          select: {
            category: true,
            modules: {
              select: {
                section: true,
                moduleNumber: true,
                difficultyTier: true,
                questions: { select: QUESTION_SELECT },
              },
            },
          },
        },
        answers: { select: { questionId: true, selectedAnswer: true } },
      },
    });

    const backupPath = path.resolve(
      process.cwd(),
      `rescore-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`
    );
    fs.writeFileSync(
      backupPath,
      JSON.stringify(
        attempts.map((a) => {
          const old = a as typeof a & {
            scoreKind?: string | null;
            scoreCurveVersion?: string | null;
          };
          return {
            id: a.id,
            rwScore: a.rwScore,
            mathScore: a.mathScore,
            totalScore: a.totalScore,
            // Null when the columns don't exist in the DB yet (dry run only).
            scoreKind: newColumns ? (old.scoreKind ?? null) : null,
            scoreCurveVersion: newColumns ? (old.scoreCurveVersion ?? null) : null,
          };
        }),
        null,
        2
      )
    );
    console.log(`Backup of ${attempts.length} attempt(s): ${backupPath}`);

    const seenExam = new Set<string>();
    let processed = 0;
    let changed = 0;
    let skipped = 0;
    let shiftSum = 0;
    let shiftN = 0;
    const fmt = (v: number | null) => (v === null ? "-" : String(v));

    for (const a of attempts) {
      processed++;
      const m1 = a as typeof a & {
        rwModule1QuestionIdsJson?: string | null;
        mathModule1QuestionIdsJson?: string | null;
      };
      const idFields: AttemptIdFields = {
        attemptType: a.attemptType,
        singleModuleSection: a.singleModuleSection,
        singleModuleTier: a.singleModuleTier,
        customQuestionIdsJson: a.customQuestionIdsJson,
        rwModule1QuestionIdsJson: m1.rwModule1QuestionIdsJson ?? null,
        mathModule1QuestionIdsJson: m1.mathModule1QuestionIdsJson ?? null,
        rwModule2QuestionIdsJson: a.rwModule2QuestionIdsJson,
        mathModule2QuestionIdsJson: a.mathModule2QuestionIdsJson,
        rwModule2Tier: a.rwModule2Tier,
        mathModule2Tier: a.mathModule2Tier,
      };
      const ids = [...new Set(referencedQuestionIds(idFields))];
      const found = ids.length
        ? await prisma.question.findMany({
            where: { id: { in: ids } },
            select: QUESTION_SELECT,
          })
        : [];

      const key = `${a.userId}|${a.examId ?? ""}`;
      const hasEarlier = a.examId ? seenExam.has(key) : false;
      if (a.examId) seenExam.add(key);

      const old = `${fmt(a.rwScore)}/${fmt(a.mathScore)}/${fmt(a.totalScore)}`;
      const gathered = gatherSections({
        ...idFields,
        modules: a.exam?.modules ?? [],
        questionsById: new Map(found.map((q) => [q.id, q])),
        answers: a.answers,
      });
      const result = gathered.ok
        ? recomputeAttemptScores({
            attemptType: a.attemptType,
            singleModuleSection: a.singleModuleSection,
            sections: gathered.sections,
            answers: a.answers,
          })
        : gathered;

      if (!result.ok) {
        skipped++;
        console.log(`${a.id} | ${a.attemptType} | ${old} → skipped | - | ${result.reason}`);
        continue;
      }

      const kind = decideScoreKind({
        attemptType: a.attemptType,
        module2Mode: a.module2Mode,
        examMode: a.examMode,
        examCategory: a.exam?.category ?? null,
        hasEarlierCompletedOnSameExam: hasEarlier,
      });
      const didChange =
        result.rwScore !== a.rwScore ||
        result.mathScore !== a.mathScore ||
        result.totalScore !== a.totalScore;
      if (didChange) changed++;
      if (result.totalScore !== null && a.totalScore !== null) {
        shiftSum += result.totalScore - a.totalScore;
        shiftN++;
      }
      console.log(
        `${a.id} | ${a.attemptType} | ${old} → ${fmt(result.rwScore)}/${fmt(result.mathScore)}/${fmt(result.totalScore)} | ${kind} | ${didChange ? "changed" : "same"}`
      );

      if (args.apply) {
        await prisma.testAttempt.update({
          where: { id: a.id },
          data: {
            rwScore: result.rwScore,
            mathScore: result.mathScore,
            totalScore: result.totalScore,
            scoreKind: kind,
            scoreCurveVersion: SCORE_CURVE_VERSION,
          },
        });
      }
    }

    console.log(
      `\nSummary: processed ${processed}, changed ${changed}, skipped ${skipped}, mean total shift ${
        shiftN ? (shiftSum / shiftN).toFixed(1) : "n/a"
      } (over ${shiftN} full-total attempts)${args.apply ? "" : " [dry run, nothing written]"}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

const invokedDirectly = /rescore-attempts\.[cm]?[jt]s$/.test(
  path.basename(process.argv[1] ?? "")
);
if (invokedDirectly) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
