import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PDFParse } from "pdf-parse";
import { PrismaClient } from "@prisma/client";

// Append connection_limit=5 and pool_timeout=30 to ensure Neon serverless pooler never starves
const dbUrl = process.env.DATABASE_URL?.includes("?")
  ? `${process.env.DATABASE_URL}&connection_limit=5&pool_timeout=30`
  : `${process.env.DATABASE_URL}?connection_limit=5&pool_timeout=30`;

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

function sanitizeString(str: string | null | undefined): string | null {
  if (!str) return null;
  return str.replace(/\0/g, "").replace(/\u0000/g, "");
}

async function main() {
  const filePath = path.join(process.cwd(), "questionbank-export-2026-11-26.pdf");
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true, email: true },
  });
  if (!admin) {
    console.error("No ADMIN user found.");
    process.exit(1);
  }

  console.log(`Loading Question Bank PDF: ${filePath}...`);
  const buf = fs.readFileSync(filePath);
  const parser: any = new PDFParse(new Uint8Array(buf));
  console.log("Extracting text from PDF (2,177 pages)...");
  const fullText = (await parser.getText()).text;
  console.log(`Extracted text. Total length: ${fullText.length} characters.`);

  // Split on Question ID: [a-f0-9]+
  const chunks = fullText
    .split(/(?=Question\s+ID:\s*[a-f0-9]+)/i)
    .filter((c: string) => c.trim().startsWith("Question"));

  console.log(`Found ${chunks.length} raw question chunks.`);

  const job = await prisma.questionImportJob.create({
    data: {
      uploadedById: admin.id,
      filename: "questionbank-export-2026-11-26.pdf",
      sourceFormat: "CLI",
      totalRows: chunks.length,
      insertedCount: 0,
      skippedDuplicates: 0,
      failedCount: 0,
      status: "COMPLETED",
    },
  });

  const questionRecords: any[] = [];
  const seenHashes = new Set<string>();

  for (let i = 0; i < chunks.length; i++) {
    const raw = chunks[i];
    const c = raw.replace(/[ \t]+/g, " ");

    const qidMatch = c.match(/Question\s+ID:\s*([a-f0-9]+)/i);
    const qid = qidMatch ? qidMatch[1].toLowerCase() : `qb-${i + 1}`;

    const domainMatch = c.match(
      /(Reading and Writing|Math)\s+(Information and Ideas|Craft and Structure|Expression of Ideas|Standard English Conventions|Algebra|Advanced Math|Problem-Solving and Data Analysis|Geometry and Trigonometry)\s+(.*?)\s+(Easy|Medium|Hard)/i
    );

    const section: "RW" | "MATH" = domainMatch && domainMatch[1].includes("Math") ? "MATH" : "RW";
    const domain = domainMatch ? domainMatch[2].trim() : "Information and Ideas";
    const skill = domainMatch ? domainMatch[3].trim() : "Central Ideas and Details";
    const difficultyStr = domainMatch ? domainMatch[4].toUpperCase() : "MEDIUM";
    const difficulty: "EASY" | "MEDIUM" | "HARD" =
      difficultyStr === "EASY" || difficultyStr === "HARD" ? difficultyStr : "MEDIUM";

    const ansMatch = c.match(/Correct\s+Answer:\s*([^\n\r]+)/i);
    const correctAnswer = ansMatch ? ansMatch[1].trim() : "A";

    const qMatch = c.match(/Question\s*\n\s*([\s\S]*?)\s*(?:Answer\s*\n|Correct\s+Answer:)/i);
    let promptText = qMatch ? qMatch[1].trim() : "";

    const optMatch = c.match(
      /Answer\s*\n\s*A\.\s*([\s\S]*?)\s*B\.\s*([\s\S]*?)\s*C\.\s*([\s\S]*?)\s*D\.\s*([\s\S]*?)\s*(?:Correct\s+Answer:)/i
    );

    let optionsJson: string | null = null;
    let questionType: "MCQ" | "SPR" = "MCQ";

    if (optMatch) {
      questionType = "MCQ";
      optionsJson = JSON.stringify([
        { label: "A", text: optMatch[1].trim().replace(/\s+/g, " ") },
        { label: "B", text: optMatch[2].trim().replace(/\s+/g, " ") },
        { label: "C", text: optMatch[3].trim().replace(/\s+/g, " ") },
        { label: "D", text: optMatch[4].trim().replace(/\s+/g, " ") },
      ]);
    } else {
      questionType = "SPR";
    }

    const ratMatch = c.match(/Rationale\s*\n\s*([\s\S]*)$/i);
    const explanation = ratMatch
      ? ratMatch[1].trim().replace(/\s+/g, " ")
      : `Official correct answer: ${correctAnswer}.`;

    // Clean up promptText
    promptText = promptText.replace(/-- Page \d+ --/g, "").replace(/\s+/g, " ").trim();

    // Split passageText if question has a reading passage
    let passageText: string | null = null;
    if (section === "RW") {
      const splitIdx = promptText.lastIndexOf("Which choice ");
      const qIdx = promptText.lastIndexOf("As used in the text");
      const bestSplit = Math.max(splitIdx, qIdx);
      if (bestSplit > 40) {
        passageText = promptText.slice(0, bestSplit).trim();
        promptText = promptText.slice(bestSplit).trim();
      }
    }

    const contentHash = crypto
      .createHash("sha256")
      .update(`QB:${qid}:${section}:${correctAnswer}:${promptText.slice(0, 40)}`)
      .digest("hex");

    if (seenHashes.has(contentHash)) continue;
    seenHashes.add(contentHash);

    questionRecords.push({
      contentHash,
      moduleId: null, // Standalone Question Bank pool for practice drills!
      orderInModule: null,
      section,
      domain: sanitizeString(domain) ?? "Information and Ideas",
      skill: sanitizeString(skill) ?? "Central Ideas and Details",
      difficulty,
      questionType,
      passageText: sanitizeString(passageText),
      promptText: sanitizeString(promptText) || `Question ${qid}`,
      optionsJson: sanitizeString(optionsJson),
      correctAnswer: sanitizeString(correctAnswer) ?? "A",
      explanation: sanitizeString(explanation) ?? "",
      status: "PUBLISHED",
      importJobId: job.id,
    });
  }

  console.log(`Prepared ${questionRecords.length} unique question records. Starting batch database inserts...`);

  const BATCH_SIZE = 250;
  let insertedTotal = 0;

  for (let b = 0; b < questionRecords.length; b += BATCH_SIZE) {
    const batch = questionRecords.slice(b, b + BATCH_SIZE);
    const res = await prisma.question.createMany({
      data: batch,
      skipDuplicates: true,
    });
    insertedTotal += res.count;
    console.log(`Inserted batch ${b / BATCH_SIZE + 1} (${res.count} inserted, total: ${insertedTotal})...`);
  }

  await prisma.questionImportJob.update({
    where: { id: job.id },
    data: {
      insertedCount: insertedTotal,
      skippedDuplicates: questionRecords.length - insertedTotal,
    },
  });

  console.log(`\n======================================================`);
  console.log(`Successfully imported ${insertedTotal} questions from Question Bank into database!`);
}

main()
  .catch((e) => {
    console.error("Import failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
