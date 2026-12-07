/**
 * Adds the December 2026 question books (data/december-parsed.json, made by extract-december-pdfs.py)
 * to the question bank and builds one adaptive December mock from them.
 *   npx tsx scripts/import-december.ts             # dry run
 *   npx tsx scripts/import-december.ts --apply     # insert as DRAFT / unpublished, write an undo file
 *   npx tsx scripts/import-december.ts --publish   # publish what --apply inserted
 * Only inserts new rows (nothing existing is changed or deleted). The undo file lists the new ids.
 */
import "dotenv/config";
import fs from "node:fs";
import { assignDifficulty, contentHash, toRow, type DecemberRow, type ParsedDecember } from "../src/lib/december";
import { IMAGE_LINE } from "../src/lib/math-images";
import { planMocks, type PoolQuestion } from "../src/lib/mock-builder";
import { MATH_TIME_LIMIT_SECONDS, RW_TIME_LIMIT_SECONDS } from "../src/lib/constants";

const FORM_CODE = "DEC-2026-1";
const CATEGORY = "DECEMBER_2026";
const SEED = 20261206;
const UNDO_PREFIX = "december-import-undo-";

function summarize(rows: DecemberRow[], difficulty: Map<string, string>) {
  const count = (f: (r: DecemberRow) => string) =>
    rows.reduce<Record<string, number>>((m, r) => ((m[f(r)] = (m[f(r)] ?? 0) + 1), m), {});
  return {
    bySection: count((r) => r.section),
    byType: count((r) => `${r.section} ${r.questionType}`),
    byDifficulty: count((r) => `${r.section} ${difficulty.get(r.key)}`),
    byDomain: count((r) => `${r.section} ${r.domain}`),
    bySkill: count((r) => `${r.section} ${r.skill}`),
    images: rows.filter((r) => IMAGE_LINE.test(r.promptText)).length,
  };
}

async function main() {
  const parsed: ParsedDecember[] = JSON.parse(fs.readFileSync("data/december-parsed.json", "utf8"));
  const built = parsed.map(toRow);
  const errors = built.filter((r): r is { key: string; error: string } => "error" in r);
  const rows = built.filter((r): r is DecemberRow => !("error" in r));
  const difficulty = assignDifficulty(rows);
  const byKey = new Map(rows.map((r) => [r.key, r]));

  const missing = rows.map((r) => IMAGE_LINE.exec(r.promptText)?.[2]).filter((p): p is string => !!p && !fs.existsSync(`public${p}`));
  const pool: PoolQuestion[] = rows.map((r) => ({
    id: r.key, section: r.section, domain: r.domain, difficulty: difficulty.get(r.key)!, questionType: r.questionType, answerCount: 0,
  }));
  const plan = planMocks(pool, 1, SEED)[0];

  console.log("parsed", parsed.length, "rows", rows.length, "errors", errors.length, "missing images", missing.length);
  errors.forEach((e) => console.log("ERROR", e.key, e.error));
  console.log(JSON.stringify(summarize(rows, difficulty), null, 1));
  console.log("mock:", plan.map((m) => `${m.section}${m.moduleNumber}${m.tier[0]}:${m.questionIds.length}`).join(" "));

  const { prisma } = await import("../src/lib/prisma");
  try {
    const hashes = new Set((await prisma.question.findMany({ where: { contentHash: { startsWith: "" } }, select: { contentHash: true } })).map((q) => q.contentHash));
    const already = rows.filter((r) => hashes.has(contentHash("BANK", r))).length;
    const exam = await prisma.exam.findUnique({ where: { formCode: FORM_CODE }, select: { id: true } });
    const sig = (passage: string | null, prompt: string, options: string | null) => `${passage ?? ""}${prompt}${options ?? ""}`;
    const texts = new Set((await prisma.question.findMany({ select: { passageText: true, promptText: true, optionsJson: true } })).map((q) => sig(q.passageText, q.promptText, q.optionsJson)));
    const sameText = rows.filter((r) => texts.has(sig(r.passageText, r.promptText, r.optionsJson))).length;
    console.log({ alreadyInBank: already, examExists: !!exam, sameTextAsExisting: sameText });

    const apply = process.argv.includes("--apply");
    const publish = process.argv.includes("--publish");
    if (apply) {
      if (errors.length || missing.length) throw new Error("Not applying: errors or missing images.");
      if (already || exam) throw new Error("Not applying: December rows or the exam already exist.");
      const undo = { bankIds: [] as string[], mockIds: [] as string[], examId: "" };
      const data = (r: DecemberRow, kind: "BANK" | "MOCK") => ({
        section: r.section, domain: r.domain, skill: r.skill, difficulty: difficulty.get(r.key)!, questionType: r.questionType,
        passageText: r.passageText, promptText: r.promptText, optionsJson: r.optionsJson, correctAnswer: r.correctAnswer,
        explanation: r.explanation, contentHash: contentHash(kind, r), status: kind === "BANK" ? "DRAFT" : "PUBLISHED",
      });
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        const made = await prisma.$transaction(chunk.map((r) => prisma.question.create({ data: data(r, "BANK"), select: { id: true } })));
        undo.bankIds.push(...made.map((m) => m.id));
      }
      console.log("bank rows inserted:", undo.bankIds.length);
      await prisma.$transaction(async (tx) => {
        const created = await tx.exam.create({
          data: {
            category: CATEGORY, formCode: FORM_CODE, title: "December 2026 SAT Practice Mock",
            description: "Full-length adaptive mock built from the December 2026 question books.",
            sourceLabel: "December 2026 • Practice", isPublished: false, orderIndex: 20,
          },
        });
        undo.examId = created.id;
        for (const m of plan) {
          const mod = await tx.module.create({
            data: { examId: created.id, section: m.section, moduleNumber: m.moduleNumber, difficultyTier: m.tier, timeLimitSeconds: m.section === "RW" ? RW_TIME_LIMIT_SECONDS : MATH_TIME_LIMIT_SECONDS },
          });
          for (let k = 0; k < m.questionIds.length; k++) {
            const row = byKey.get(m.questionIds[k])!;
            const q = await tx.question.create({ data: { ...data(row, "MOCK"), moduleId: mod.id, orderInModule: k + 1 }, select: { id: true } });
            undo.mockIds.push(q.id);
          }
        }
      }, { timeout: 120_000, maxWait: 30_000 });
      const file = `${UNDO_PREFIX}${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
      fs.writeFileSync(file, JSON.stringify(undo, null, 1));
      console.log(`Applied: ${undo.bankIds.length} bank rows (DRAFT), exam ${FORM_CODE} (unpublished) with ${undo.mockIds.length} questions. Undo file: ${file}`);
    } else if (publish) {
      const files = fs.readdirSync(".").filter((f) => f.startsWith(UNDO_PREFIX)).sort();
      if (!files.length) throw new Error("No undo file; run --apply first.");
      const undo = JSON.parse(fs.readFileSync(files[files.length - 1], "utf8"));
      const q = await prisma.question.updateMany({ where: { id: { in: undo.bankIds }, status: "DRAFT" }, data: { status: "PUBLISHED" } });
      const e = await prisma.exam.updateMany({ where: { id: undo.examId }, data: { isPublished: true } });
      console.log(`Published ${q.count} bank questions and ${e.count} exam.`);
    } else if (process.argv.includes("--reset")) {
      // Removes exactly what the latest --apply inserted, only if nobody has used it yet.
      const files = fs.readdirSync(".").filter((f) => f.startsWith(UNDO_PREFIX)).sort();
      if (!files.length) throw new Error("No undo file; nothing to reset.");
      const undo = JSON.parse(fs.readFileSync(files[files.length - 1], "utf8"));
      const ids: string[] = [...undo.bankIds, ...undo.mockIds];
      const answers = await prisma.userAnswer.count({ where: { questionId: { in: ids } } });
      const attempts = await prisma.testAttempt.count({ where: { examId: undo.examId } });
      const published = await prisma.question.count({ where: { id: { in: undo.bankIds }, status: "PUBLISHED" } });
      const drills = await prisma.practiceDrillSession.findMany({ select: { questionIdsJson: true } });
      const inDrills = drills.filter((d) => ids.some((id) => d.questionIdsJson.includes(id))).length;
      console.log({ undoFile: files[files.length - 1], answers, attempts, published, inDrills });
      if (answers || attempts || published || inDrills) throw new Error("Not resetting: December rows are in use or published.");
      await prisma.$transaction([
        prisma.question.deleteMany({ where: { id: { in: ids } } }),
        prisma.exam.deleteMany({ where: { id: undo.examId, formCode: FORM_CODE } }),
      ]);
      fs.renameSync(files[files.length - 1], files[files.length - 1].replace(UNDO_PREFIX, "december-import-reset-"));
      console.log(`Reset: removed ${ids.length} questions and exam ${FORM_CODE}.`);
    } else console.log("Dry run: nothing written.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
