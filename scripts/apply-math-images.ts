/**
 * Points the damaged math questions at the images from crop-math-images.py.
 *   npx tsx scripts/apply-math-images.ts            # dry run
 *   npx tsx scripts/apply-math-images.ts --apply    # back up, then update text and answer keys
 *   npx tsx scripts/apply-math-images.ts --publish  # republish what the hide backup had published
 * Run --apply and --publish only after the images are live on the website.
 */
import "dotenv/config";
import fs from "node:fs";
import crypto from "node:crypto";
import { PDFParse } from "pdf-parse";
import { prisma } from "../src/lib/prisma";
import { CHOICE_PLACEHOLDERS, IMAGE_LINE, imageLine, normalizeSprKey } from "../src/lib/math-images";

const PDF = "questionbank-export-2026-11-27.pdf";
const HIDE_BACKUP = "hide-math-backup-2026-12-04T23-18-58-732Z.json";

interface Entry { image: string; rationale: string; hasChoices: boolean; typedKeys: string[] }

const squash = (s: string | null | undefined) =>
  (s ?? "").replaceAll(String.fromCharCode(0), "").replace(/-- \d+ of \d+ --|-- Page \d+ --/g, "").replace(/\s+/g, "");

async function pdfQuestions() {
  const text = (await new PDFParse(new Uint8Array(fs.readFileSync(PDF)) as any).getText()).text;
  return text
    .split(/(?=Question\s+ID:\s*[a-f0-9]+)/i)
    .filter((c) => c.trim().startsWith("Question"))
    .map((raw) => {
      const c = raw.replace(/[ \t]+/g, " ");
      return {
        qid: c.match(/Question\s+ID:\s*([a-f0-9]+)/i)![1],
        prompt: squash(c.match(/Question\s*\n\s*([\s\S]*?)\s*(?:Answer\s*\n|Correct\s+Answer:)/i)?.[1]),
        explanation: squash(c.match(/Rationale\s*\n\s*([\s\S]*)$/i)?.[1]),
      };
    });
}

async function main() {
  const manifest: Record<string, Entry> = JSON.parse(fs.readFileSync("data/math-q-manifest.json", "utf8"));
  const hidden = JSON.parse(fs.readFileSync(HIDE_BACKUP, "utf8")) as {
    questionIdsPreviouslyPublished: string[];
    examIdsPreviouslyPublished: string[];
  };
  const pdf = await pdfQuestions();
  const rows = await prisma.question.findMany({
    where: {
      section: "MATH",
      OR: [{ id: { in: hidden.questionIdsPreviouslyPublished } }, { module: { examId: { in: hidden.examIdsPreviouslyPublished } } }],
    },
  });

  function findQid(row: (typeof rows)[number]) {
    const done = IMAGE_LINE.exec(row.promptText)?.[2].match(/([a-f0-9]{8})\.png$/)?.[1];
    if (done) return done;
    const hashed = pdf.find((q) =>
      crypto.createHash("sha256").update(`QB:${q.qid}:${row.section}:${row.correctAnswer}:${row.promptText.slice(0, 40)}`).digest("hex") === row.contentHash);
    if (hashed) return hashed.qid;
    const placeholder = row.promptText.match(/^Question ([a-f0-9]{8})$/)?.[1];
    if (placeholder) return placeholder;
    const explanation = squash(row.explanation);
    if (explanation.length <= 40) return undefined;
    let hits = pdf.filter((q) => q.explanation.slice(0, 200) === explanation.slice(0, 200));
    if (hits.length > 1) hits = hits.filter((q) => q.prompt === squash(row.promptText));
    return hits.length === 1 ? hits[0].qid : undefined;
  }

  const updates: { id: string; qid: string; before: object; after: Record<string, string | null> }[] = [];
  const unmapped: string[] = [];
  const unresolved: string[] = [];
  const seen = new Set<string>();
  let retyped = 0, keyChanges = 0;
  for (const row of rows) {
    const qid = findQid(row);
    const entry = qid ? manifest[qid] : undefined;
    if (!qid || !entry) { unmapped.push(row.id); continue; }
    if (seen.has(qid)) throw new Error(`Two rows map to ${qid}`);
    seen.add(qid);

    let questionType: string = row.questionType;
    let key: string | null;
    if (entry.hasChoices) {
      questionType = "MCQ";
      // The buttons only say "Choice A", so the key must be confirmed by the PDF.
      const printed = /^[A-D]$/.test(entry.typedKeys[0] ?? "") ? entry.typedKeys[0] : undefined;
      // After --apply the explanation is an image, so a repaired row keeps the key that was confirmed then.
      const explained = IMAGE_LINE.test(row.promptText) ? row.correctAnswer : row.explanation.match(/^Choice ([A-D]) is correct/)?.[1];
      const confirmed = printed ?? explained ?? null;
      // Rows imported as typed answers had no "Correct Answer" line, so their stored key was defaulted.
      key = row.questionType === "SPR" || confirmed === row.correctAnswer ? confirmed : null;
    } else {
      questionType = "SPR";
      const raw = /^[A-D]$/.test(row.correctAnswer) ? entry.typedKeys.join(", ") : row.correctAnswer;
      key = normalizeSprKey(raw);
    }
    if (!key) { unresolved.push(`${qid} (${row.id}) stored key ${row.correctAnswer}`); continue; }
    if (questionType !== row.questionType) retyped++;
    if (key !== row.correctAnswer) keyChanges++;

    updates.push({
      id: row.id,
      qid,
      before: {
        id: row.id, questionType: row.questionType, passageText: row.passageText, promptText: row.promptText,
        optionsJson: row.optionsJson, correctAnswer: row.correctAnswer, explanation: row.explanation,
      },
      after: {
        questionType,
        passageText: null,
        promptText: imageLine("Question", entry.image),
        optionsJson: questionType === "MCQ" ? CHOICE_PLACEHOLDERS : null,
        correctAnswer: key,
        explanation: imageLine("Explanation", entry.rationale),
      },
    });
  }

  // Typed answers elsewhere that list alternatives with commas are graded as one string today.
  const others = await prisma.question.findMany({
    where: { questionType: "SPR", id: { notIn: rows.map((r) => r.id) }, correctAnswer: { contains: "," } },
    select: { id: true, correctAnswer: true },
  });
  const otherKeys = others.flatMap((q) => {
    const key = normalizeSprKey(q.correctAnswer);
    return key && key !== q.correctAnswer ? [{ id: q.id, before: q.correctAnswer, after: key }] : [];
  });

  const files = updates.flatMap((u) => [u.after.promptText!, u.after.explanation!]).map((l) => `public${IMAGE_LINE.exec(l)![2]}`);
  const missing = files.filter((f) => !fs.existsSync(f));
  console.log({ rows: rows.length, updates: updates.length, unmapped: unmapped.length, unresolved: unresolved.length, retyped, keyChanges, otherCommaKeys: otherKeys.length, missingImages: missing.length });
  console.log("unmapped (left as they are):", unmapped.join(" "));
  unresolved.forEach((u) => console.log("UNRESOLVED", u));
  fs.writeFileSync("data/math-q-plan.json", JSON.stringify({ updates, otherKeys }, null, 1));

  if (process.argv.includes("--apply")) {
    if (missing.length || unresolved.length) throw new Error("Not applying: missing images or unresolved keys.");
    const file = `math-image-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    fs.writeFileSync(file, JSON.stringify({ rows: updates.map((u) => u.before), otherKeys }, null, 1));
    const writes = [
      ...updates.map((u) => prisma.question.update({ where: { id: u.id }, data: u.after as any })),
      ...otherKeys.map((k) => prisma.question.update({ where: { id: k.id }, data: { correctAnswer: k.after } })),
    ];
    for (let i = 0; i < writes.length; i += 100) {
      await prisma.$transaction(writes.slice(i, i + 100));
      console.log(`written ${Math.min(i + 100, writes.length)} / ${writes.length}`);
    }
    console.log(`Applied. Backup: ${file}`);
  } else if (process.argv.includes("--publish")) {
    // Covers bank and mock rows alike, so a half-finished --apply cannot be published.
    const left = rows.filter((r) => !unmapped.includes(r.id) && !IMAGE_LINE.test(r.promptText));
    if (unresolved.length) throw new Error(`${unresolved.length} questions have an unresolved answer key.`);
    if (left.length) throw new Error(`${left.length} questions have not been repaired yet; run --apply first.`);
    const ids = updates.map((u) => u.id).filter((id) => hidden.questionIdsPreviouslyPublished.includes(id));
    const q = await prisma.question.updateMany({ where: { id: { in: ids } }, data: { status: "PUBLISHED" } });
    const e = await prisma.exam.updateMany({ where: { id: { in: hidden.examIdsPreviouslyPublished } }, data: { isPublished: true } });
    console.log(`Published ${q.count} questions and ${e.count} exams.`);
  } else console.log("Dry run: nothing written. Plan: data/math-q-plan.json");
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
