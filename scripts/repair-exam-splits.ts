/**
 * Repairs mis-split November 2026 questions. Dry run by default.
 *   npx tsx scripts/repair-exam-splits.ts          # show proposed changes
 *   npx tsx scripts/repair-exam-splits.ts --apply  # back up, then update
 * Changes question text and two misread answer keys; question IDs and saved user answers stay.
 */
import "dotenv/config";
import fs from "node:fs";
import { PDFParse } from "pdf-parse";
import { prisma } from "../src/lib/prisma";
import { parseExamItems, type PdfItem } from "../src/lib/exam-pdf-parse";
import { escapeDollars, rebuild, splitAtLastMarkers, stripChrome } from "../src/lib/exam-repair";

const norm = (s: string) => s.replace(/\s+/g, "");

// Hand-checked fixes where the PDF text itself is ambiguous (a stray "B", stacked fractions, exponents).
const MANUAL: Record<string, { prompt?: string; options?: string[] }> = {
  "A MATH M2 Q6": { options: ["(x + 7)² + (y + 1)² = 81", "(x + 7)² + (y + 1)² = 9", "(x − 7)² + (y − 1)² = 81", "(x − 7)² + (y − 1)² = 9"] },
  "B MATH M2 Q17": {
    prompt: [
      "The table summarizes the distribution by direction and by speed of 65 objects moving in three different directions. Speeds are in meters per second.",
      "- Direction A: less than 20: 6; 20 to 30: 4; greater than 30: 5; total: 15",
      "- Direction B: less than 20: 11; 20 to 30: 8; greater than 30: 13; total: 32",
      "- Direction C: less than 20: 9; 20 to 30: 2; greater than 30: 7; total: 18",
      "- All directions: less than 20: 26; 20 to 30: 14; greater than 30: 25; total: 65",
      "One of these objects will be selected at random. What is the probability of selecting an object moving in direction B, given that the object has a speed of at most 30 meters per second?",
    ].join("\n"),
    options: ["13/65", "13/25", "19/65", "19/40"],
  },
  "C MATH M1 Q13": {
    options: [
      "The median of B is 24 greater than that of A, and the standard deviation of B is 24 times that of A.",
      "The mean of B equals the mean of A, and the standard deviation of B is 24 greater.",
      "Both the mean and standard deviation of B are 24 greater.",
      "The mean of B is 24 greater than that of A, and the standard deviation of B equals that of A.",
    ],
  },
  "D MATH M2 Q17": {
    prompt: [
      "The table summarizes 64 objects by direction and speed. Speeds are in meters per second.",
      "- Direction A: less than 20: 10; 20 to 30: 8; greater than 30: 4; total: 22",
      "- Direction B: less than 20: 6; 20 to 30: 9; greater than 30: 8; total: 23",
      "- Direction C: less than 20: 4; 20 to 30: 8; greater than 30: 7; total: 19",
      "- All directions: less than 20: 20; 20 to 30: 25; greater than 30: 19; total: 64",
      "An object is selected at random. What is the probability that it is moving in direction B, given that its speed is at most 30 meters per second?",
    ].join("\n"),
    options: ["15/23", "8/64", "15/45", "15/64"],
  },
  // Checked by hand: the only mismatch with the PDF text is stray subscripts and graph labels.
  "A RW M1 Q5": {},
  "A MATH M1 Q7": {},
  "A MATH M1 Q18": {},
  "D MATH M1 Q13": {
    prompt: "A bus costs $1,200 for the first 3 hours and $40 per hour afterward. If the total for t hours, where t > 3, is $1,400, which equation represents this?",
  },
};

async function readPdf(form: string) {
  const buf = fs.readFileSync(`data/exam-pdfs/november-2026/FlashSAT-November-2026-Form-${form}.pdf`);
  const parser: any = new PDFParse(new Uint8Array(buf));
  const doc = await parser.load();
  const items: PdfItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    for (const i of content.items as any[])
      items.push({ str: i.str, x: i.transform[4], y: i.transform[5], size: Math.abs(i.transform[0]), page: p });
  }
  return parseExamItems(items);
}

function slot(i: number) {
  if (i < 27) return ["RW", 1, "BASE", i + 1] as const;
  if (i < 54) return ["RW", 2, "HARD", i - 26] as const;
  if (i < 76) return ["MATH", 1, "BASE", i - 53] as const;
  return ["MATH", 2, "HARD", i - 75] as const;
}

async function main() {
  const changes: { name: string; before: any; after: any; check: string }[] = [];
  for (const form of "ABCD") {
    const parsed = await readPdf(form);
    if (parsed.length !== 98) throw new Error(`Form ${form}: parsed ${parsed.length} questions`);
    const rows = await prisma.question.findMany({
      where: { module: { exam: { formCode: `NOV-2026-${form}` } }, questionType: "MCQ" },
      include: { module: true },
    });
    for (const [i, pdf] of parsed.entries()) {
      const [section, mod, tier, order] = slot(i);
      const row = rows.find((r) => r.section === section && r.module!.moduleNumber === mod && r.module!.difficultyTier === tier && r.orderInModule === order);
      if (!row || !pdf.options) continue;
      const old: { label: string; text: string }[] = JSON.parse(row.optionsJson || "[]");
      if (old.length !== 4) continue;
      const oldText = old.map((o) => o.text);
      const newLen = pdf.options.map((o) => stripChrome(o.text).length);
      // Broken = a stored choice holds much more text than the PDF's choice, or has page furniture.
      const swallowed = oldText.some((t, k) => (newLen[k] > 0 && t.length - newLen[k] > 25) || /\?\s+A\s/.test(t));
      if (!swallowed) continue;

      const full = rebuild([row.passageText, row.promptText].filter(Boolean).join(" "), oldText);
      let stem: string, options: string[], check: string;
      const pdfStem = [pdf.passage, pdf.prompt].filter(Boolean).join(" ");
      const pdfOpts = pdf.options.map((o) => stripChrome(o.text));
      const fromPdf = rebuild(pdfStem, pdfOpts);
      if (section === "RW" && norm(stripChrome(full)) === norm(fromPdf)) {
        [stem, options, check] = [pdfStem, pdfOpts, "matches PDF exactly"];
      } else {
        const split = splitAtLastMarkers(full);
        if (!split) { console.log(`SKIP ${form} ${section} M${mod} Q${order}: no clean split`); continue; }
        ({ stem, options } = split);
        check = options.every((t, k) => norm(t) === norm(pdfOpts[k])) ? "choices match PDF" : "REVIEW";
      }
      let passageText: string | null = null;
      let promptText = stem;
      if (section === "RW") {
        const at = stem.lastIndexOf(pdf.prompt.slice(0, 25));
        if (at > 0) [passageText, promptText] = [stem.slice(0, at).trim(), stem.slice(at).trim()];
        else check = "REVIEW";
      }
      const fix = MANUAL[`${form} ${section} M${mod} Q${order}`];
      if (fix) {
        promptText = fix.prompt ?? promptText;
        options = fix.options ?? options;
        check = "hand-checked";
      }
      changes.push({
        name: `${form} ${section} M${mod} Q${order}`,
        check,
        before: { id: row.id, passageText: row.passageText, promptText: row.promptText, optionsJson: row.optionsJson },
        after: {
          passageText: passageText && escapeDollars(passageText),
          promptText: escapeDollars(promptText),
          optionsJson: JSON.stringify(options.map((text, k) => ({ label: "ABCD"[k], text: escapeDollars(text) }))),
        },
      });
    }
  }

  // Typed-answer questions at the end of a module also picked up the next module's heading.
  const typed = await prisma.question.findMany({
    where: { module: { exam: { formCode: { startsWith: "NOV-2026-" } } }, questionType: "SPR" },
    include: { module: { include: { exam: true } } },
  });
  for (const row of typed) {
    if (!/\d+ questions · \d+ minutes/.test(row.promptText)) continue;
    const promptText = stripChrome(row.promptText).replace(/\s*Answer:\s*$/, "");
    changes.push({
      name: `${row.module!.exam.formCode!.slice(-1)} ${row.section} M${row.module!.moduleNumber} Q${row.orderInModule}`,
      check: "page heading removed",
      before: { id: row.id, passageText: row.passageText, promptText: row.promptText, optionsJson: row.optionsJson },
      after: { passageText: row.passageText, promptText: escapeDollars(promptText), optionsJson: row.optionsJson },
    });
  }

  // The import also misread two answers in Form C; these are the values in the PDF's answer key.
  const keys = [
    { form: "C", order: 12, correctAnswer: "5/12|0.416|0.417" },
    { form: "C", order: 13, correctAnswer: "D" },
  ];
  for (const k of keys) {
    const row = await prisma.question.findFirstOrThrow({
      where: { orderInModule: k.order, section: "MATH", module: { moduleNumber: 1, exam: { formCode: `NOV-2026-${k.form}` } } },
      include: { _count: { select: { answers: true } } },
    });
    if (row.correctAnswer === k.correctAnswer) continue;
    const name = `${k.form} MATH M1 Q${k.order}`;
    let change = changes.find((c) => c.name === name);
    if (!change) {
      const text = { passageText: row.passageText, promptText: row.promptText, optionsJson: row.optionsJson };
      change = { name, check: "answer key", before: { id: row.id, ...text }, after: { ...text } };
      changes.push(change);
    }
    change.before.correctAnswer = row.correctAnswer;
    change.after.correctAnswer = k.correctAnswer;
    console.log(`Answer key ${name}: "${row.correctAnswer}" -> "${k.correctAnswer}" (${row._count.answers} saved user answers)`);
  }

  if (process.argv.includes("--review"))
    for (const c of changes.filter((x) => x.check === "REVIEW")) console.log(`### ${c.name}`, { before: c.before, after: c.after });
  for (const c of changes) {
    const o = JSON.parse(c.after.optionsJson || "[]").map((x: any) => `${x.label}) ${x.text}`).join("  ");
    console.log(`\n== ${c.name} [${c.check}]\n  Q: …${c.after.promptText.slice(-110)}\n  ${o}`);
  }
  console.log(`\n${changes.length} questions to repair; ${changes.filter((c) => c.check === "REVIEW").length} need review.`);

  if (process.argv.includes("--apply")) {
    const file = `nov2026-split-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    fs.writeFileSync(file, JSON.stringify(changes.map((c) => c.before), null, 2));
    await prisma.$transaction(changes.map((c) => prisma.question.update({ where: { id: c.before.id }, data: c.after })));
    console.log(`Applied. Backup: ${file}`);
  } else console.log("Dry run: nothing written.");
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
