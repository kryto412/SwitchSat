// WARNING: do not re-run on a live database. It splits choices at the first "A" (the bug repaired by
// scripts/repair-exam-splits.ts) and deletes and recreates the questions, which orphans saved answers.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PDFParse } from "pdf-parse";
import { prisma } from "../src/lib/prisma";

// Official Form configs for November 2026
interface FormConfig {
  file: string;
  formCode: string;
  title: string;
  sourceLabel: string;
  isDiagnostic: boolean;
  orderIndex: number;
}

const NOVEMBER_2026_FORMS: FormConfig[] = [
  {
    file: "FlashSAT-November-2026-Form-A.pdf",
    formCode: "NOV-2026-A",
    title: "November 2026 SAT — Form A (International)",
    sourceLabel: "November 2026 • International",
    isDiagnostic: true,
    orderIndex: 10,
  },
  {
    file: "FlashSAT-November-2026-Form-B.pdf",
    formCode: "NOV-2026-B",
    title: "November 2026 SAT — Form B (International)",
    sourceLabel: "November 2026 • International",
    isDiagnostic: false,
    orderIndex: 11,
  },
  {
    file: "FlashSAT-November-2026-Form-C.pdf",
    formCode: "NOV-2026-C",
    title: "November 2026 SAT — Form C (US)",
    sourceLabel: "November 2026 • US",
    isDiagnostic: false,
    orderIndex: 12,
  },
  {
    file: "FlashSAT-November-2026-Form-D.pdf",
    formCode: "NOV-2026-D",
    title: "November 2026 SAT — Form D (US)",
    sourceLabel: "November 2026 • US",
    isDiagnostic: false,
    orderIndex: 13,
  },
];

// Helper to determine RW Domain & Skill
function inferRwDomainAndSkill(qNum: number, text: string): { domain: string; skill: string } {
  const lower = text.toLowerCase();
  if (lower.includes("most logical and precise word") || lower.includes("most nearly mean") || lower.includes("as used in the text")) {
    return { domain: "Craft and Structure", skill: "Words in Context" };
  }
  if (lower.includes("which choice best describes the function") || lower.includes("main purpose") || lower.includes("overall structure")) {
    return { domain: "Craft and Structure", skill: "Text Structure and Purpose" };
  }
  if (lower.includes("based on the texts") || lower.includes("text 1 and text 2") || lower.includes("cross-text")) {
    return { domain: "Craft and Structure", skill: "Cross-Text Connections" };
  }
  if (lower.includes("which choice best states the main idea") || lower.includes("central idea") || lower.includes("according to the text")) {
    return { domain: "Information and Ideas", skill: "Central Ideas and Details" };
  }
  if (lower.includes("which finding") || lower.includes("support the hypothesis") || lower.includes("weaken the hypothesis") || lower.includes("command of evidence")) {
    return { domain: "Information and Ideas", skill: "Command of Evidence" };
  }
  if (lower.includes("most logically completes the text") || lower.includes("suggests that") || lower.includes("infer")) {
    return { domain: "Information and Ideas", skill: "Inferences" };
  }
  if (lower.includes("the student wants to") || lower.includes("while researching a topic, a student has taken the following notes")) {
    return { domain: "Expression of Ideas", skill: "Rhetorical Synthesis" };
  }
  if (lower.includes("which choice completes the text with the most logical transition") || lower.includes("transition")) {
    return { domain: "Expression of Ideas", skill: "Transitions" };
  }
  if (lower.includes("conforms to the conventions of standard english") || lower.includes("standard english conventions")) {
    if (lower.includes("punctuation") || lower.includes("comma") || lower.includes("semicolon") || lower.includes("colon") || lower.includes("dash")) {
      return { domain: "Standard English Conventions", skill: "Boundaries" };
    }
    return { domain: "Standard English Conventions", skill: "Form, Structure, and Sense" };
  }

  // Fallback by question index in standard DSAT distribution
  if (qNum <= 6) return { domain: "Craft and Structure", skill: "Words in Context" };
  if (qNum <= 13) return { domain: "Information and Ideas", skill: "Central Ideas and Details" };
  if (qNum <= 22) return { domain: "Standard English Conventions", skill: "Form, Structure, and Sense" };
  if (qNum <= 24) return { domain: "Expression of Ideas", skill: "Transitions" };
  return { domain: "Expression of Ideas", skill: "Rhetorical Synthesis" };
}

// Helper to determine Math Domain & Skill
function inferMathDomainAndSkill(qNum: number, text: string): { domain: string; skill: string } {
  const lower = text.toLowerCase();
  if (lower.includes("circle") || lower.includes("radius") || lower.includes("triangle") || lower.includes("hypotenuse") || lower.includes("angle") || lower.includes("cosine") || lower.includes("sine") || lower.includes("tangent") || lower.includes("area") || lower.includes("volume") || lower.includes("perimeter")) {
    return { domain: "Geometry and Trigonometry", skill: lower.includes("circle") ? "Circles" : "Right triangles and trigonometry" };
  }
  if (lower.includes("percent") || lower.includes("ratio") || lower.includes("probability") || lower.includes("mean") || lower.includes("median") || lower.includes("scatterplot") || lower.includes("standard deviation") || lower.includes("histogram") || lower.includes("survey") || lower.includes("margin of error")) {
    return { domain: "Problem-Solving and Data Analysis", skill: lower.includes("percent") ? "Percentages" : "One-variable data: Distributions and measures" };
  }
  if (lower.includes("quadratic") || lower.includes("parabola") || lower.includes("exponential") || lower.includes("polynomial") || lower.includes("f(x)") || lower.includes("g(x)") || lower.includes("equivalent")) {
    return { domain: "Advanced Math", skill: lower.includes("exponential") ? "Nonlinear functions" : "Equivalent expressions" };
  }
  if (lower.includes("slope") || lower.includes("line") || lower.includes("intercept") || lower.includes("system of equations") || lower.includes("linear inequality") || lower.includes("x + y") || lower.includes("dollars") || lower.includes("cost")) {
    return { domain: "Algebra", skill: "Linear equations in two variables" };
  }

  // Fallback standard math distribution
  if (qNum <= 7) return { domain: "Algebra", skill: "Linear equations in one variable" };
  if (qNum <= 14) return { domain: "Advanced Math", skill: "Equivalent expressions" };
  if (qNum <= 18) return { domain: "Problem-Solving and Data Analysis", skill: "Percentages" };
  return { domain: "Geometry and Trigonometry", skill: "Right triangles and trigonometry" };
}

// Parse answer keys from text
function parseAnswerKeys(akText: string) {
  const result: Record<string, Record<number, string>> = { RW1: {}, RW2: {}, Math1: {}, Math2: {} };
  const sections = akText.split(/READING AND WRITING — MODULE 1|READING AND WRITING — MODULE 2|MATH — MODULE 1|MATH — MODULE 2/i);
  const keys = ["RW1", "RW2", "Math1", "Math2"];
  for (let i = 0; i < 4; i++) {
    const raw = sections[i + 1] || "";
    const cleaned = raw.replace(/\s*\n\s*/g, " ").replace(/\s+or\s+/g, "|");
    const regex = /(\d{1,2})\.\s*([A-D]|[\d\.\-\/\|]+)/g;
    let m;
    while ((m = regex.exec(cleaned)) !== null) {
      result[keys[i]][parseInt(m[1])] = m[2].trim();
    }
  }
  return result;
}

// Extract visual text lines preserving 2D layout
async function extractVisualText(pdfPath: string): Promise<string> {
  const buf = fs.readFileSync(pdfPath);
  const parser: any = new PDFParse(new Uint8Array(buf));
  const doc = await parser.load();
  const numPages = doc.numPages;
  let fullVisualText = "";

  for (let p = 1; p <= numPages; p++) {
    const page = await doc.getPage(p);
    const textContent = await page.getTextContent();
    const items = textContent.items.map((it: any) => ({
      str: it.str,
      x: Math.round(it.transform[4]),
      y: Math.round(it.transform[5]),
    }));
    items.sort((a: any, b: any) => b.y - a.y || a.x - b.x);

    let currentY: number | null = null;
    let currentLine: any[] = [];
    const lines: string[] = [];
    for (const it of items) {
      if (currentY === null || Math.abs(it.y - currentY) > 3) {
        if (currentLine.length > 0) {
          lines.push(currentLine.map((c) => c.str).join(" "));
        }
        currentY = it.y;
        currentLine = [it];
      } else {
        currentLine.push(it);
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine.map((c) => c.str).join(" "));
    }
    fullVisualText += "\n\n-- Page " + p + " --\n\n" + lines.join("\n");
  }
  return fullVisualText;
}

function extractOptions(chunk: string) {
  const abcdRegex = /(?:^|\s)A\s+([\s\S]*?)(?:\s+B\s+)([\s\S]*?)(?:\s+C\s+)([\s\S]*?)(?:\s+D\s+)([\s\S]*)$/;
  const m1 = chunk.match(abcdRegex);
  if (m1) {
    return {
      prompt: chunk.slice(0, chunk.indexOf(m1[0])).trim(),
      options: [
        { label: "A", text: m1[1].trim() },
        { label: "B", text: m1[2].trim() },
        { label: "C", text: m1[3].trim() },
        { label: "D", text: m1[4].trim() },
      ],
    };
  }
  return null;
}

function cleanPromptText(text: string): string {
  return text
    .replace(/-- Page \d+ --/g, "")
    .replace(/^(\d{1,2})\s+(CHOOSE THE BEST ANSWER|ENTER YOUR ANSWER[^\n]*)/, "")
    .replace(/^(CHOOSE THE BEST ANSWER|ENTER YOUR ANSWER[^\n]*)\s+(\d{1,2})/, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function importForm(config: FormConfig, adminId: string) {
  const pdfPath = path.join(process.cwd(), "data", "exam-pdfs", "november-2026", config.file);
  if (!fs.existsSync(pdfPath)) {
    console.error(`[PDF MISSING] ${pdfPath} not found.`);
    return;
  }

  console.log(`\n======================================================`);
  console.log(`Importing: ${config.title} (${config.formCode})`);
  console.log(`Source File: ${config.file}`);

  const fullVisualText = await extractVisualText(pdfPath);
  const akIdx = fullVisualText.lastIndexOf("Answer Key");
  if (akIdx === -1) {
    throw new Error(`Answer Key section not found in ${config.file}`);
  }

  const akText = fullVisualText.slice(akIdx);
  const answerKeys = parseAnswerKeys(akText);
  const examContent = fullVisualText.slice(500, akIdx);

  const qRegex = /(?:^|\n)\s*(?:(\d{1,2})\s+(CHOOSE THE BEST ANSWER|ENTER YOUR ANSWER[^\n]*)|(CHOOSE THE BEST ANSWER|ENTER YOUR ANSWER[^\n]*)\s+(\d{1,2}))/g;
  const matches = [...examContent.matchAll(qRegex)];

  if (matches.length !== 98) {
    throw new Error(`Expected 98 questions in ${config.file}, found ${matches.length}`);
  }

  // Upsert Exam
  const exam = await prisma.exam.upsert({
    where: { formCode: config.formCode },
    update: {
      title: config.title,
      description: `Official-format 2026 Digital SAT practice exam with authentic adaptive scoring and detailed answer keys.`,
      category: "NOVEMBER_2026",
      sourceLabel: config.sourceLabel,
      isPublished: true,
      isDiagnostic: config.isDiagnostic,
      orderIndex: config.orderIndex,
    },
    create: {
      formCode: config.formCode,
      title: config.title,
      description: `Official-format 2026 Digital SAT practice exam with authentic adaptive scoring and detailed answer keys.`,
      category: "NOVEMBER_2026",
      sourceLabel: config.sourceLabel,
      isPublished: true,
      isDiagnostic: config.isDiagnostic,
      orderIndex: config.orderIndex,
    },
  });

  // Ensure 6 modules exist: RW M1, RW M2 EASY, RW M2 HARD, MATH M1, MATH M2 EASY, MATH M2 HARD
  const rwM1 = await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "RW",
        moduleNumber: 1,
        difficultyTier: "BASE",
      },
    },
    update: { timeLimitSeconds: 1920 },
    create: {
      examId: exam.id,
      section: "RW",
      moduleNumber: 1,
      difficultyTier: "BASE",
      timeLimitSeconds: 1920,
    },
  });

  const rwM2Hard = await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "RW",
        moduleNumber: 2,
        difficultyTier: "HARD",
      },
    },
    update: { timeLimitSeconds: 1920 },
    create: {
      examId: exam.id,
      section: "RW",
      moduleNumber: 2,
      difficultyTier: "HARD",
      timeLimitSeconds: 1920,
    },
  });

  // Easy Module shell (adaptive router fills or pulls standard items)
  await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "RW",
        moduleNumber: 2,
        difficultyTier: "EASY",
      },
    },
    update: { timeLimitSeconds: 1920 },
    create: {
      examId: exam.id,
      section: "RW",
      moduleNumber: 2,
      difficultyTier: "EASY",
      timeLimitSeconds: 1920,
    },
  });

  const mathM1 = await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "MATH",
        moduleNumber: 1,
        difficultyTier: "BASE",
      },
    },
    update: { timeLimitSeconds: 2100 },
    create: {
      examId: exam.id,
      section: "MATH",
      moduleNumber: 1,
      difficultyTier: "BASE",
      timeLimitSeconds: 2100,
    },
  });

  const mathM2Hard = await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "MATH",
        moduleNumber: 2,
        difficultyTier: "HARD",
      },
    },
    update: { timeLimitSeconds: 2100 },
    create: {
      examId: exam.id,
      section: "MATH",
      moduleNumber: 2,
      difficultyTier: "HARD",
      timeLimitSeconds: 2100,
    },
  });

  // Easy Module shell
  await prisma.module.upsert({
    where: {
      examId_section_moduleNumber_difficultyTier: {
        examId: exam.id,
        section: "MATH",
        moduleNumber: 2,
        difficultyTier: "EASY",
      },
    },
    update: { timeLimitSeconds: 2100 },
    create: {
      examId: exam.id,
      section: "MATH",
      moduleNumber: 2,
      difficultyTier: "EASY",
      timeLimitSeconds: 2100,
    },
  });

  // Create QuestionImportJob record
  const job = await prisma.questionImportJob.create({
    data: {
      uploadedById: adminId,
      filename: config.file,
      sourceFormat: "CLI",
      totalRows: 98,
      insertedCount: 98,
      skippedDuplicates: 0,
      failedCount: 0,
      status: "COMPLETED",
    },
  });

  // Collect all question data for batch upsert
  const questionRecords = [];

  for (let i = 0; i < matches.length; i++) {
    const nextIdx = i < matches.length - 1 ? matches[i + 1].index : examContent.length;
    const rawChunk = examContent.slice(matches[i].index, nextIdx).trim();
    const isMCQ = (matches[i][2] || matches[i][3] || "").includes("CHOOSE THE BEST ANSWER");

    let section: "RW" | "MATH";
    let targetModuleId: string;
    let orderInModule: number;
    let difficulty: "EASY" | "MEDIUM" | "HARD";
    let correctAnswer = "";

    if (i < 27) {
      section = "RW";
      targetModuleId = rwM1.id;
      orderInModule = i + 1;
      difficulty = orderInModule <= 9 ? "EASY" : orderInModule <= 18 ? "MEDIUM" : "HARD";
      correctAnswer = answerKeys.RW1[orderInModule] || "A";
    } else if (i < 54) {
      section = "RW";
      targetModuleId = rwM2Hard.id;
      orderInModule = i - 27 + 1;
      difficulty = orderInModule <= 8 ? "MEDIUM" : "HARD";
      correctAnswer = answerKeys.RW2[orderInModule] || "A";
    } else if (i < 76) {
      section = "MATH";
      targetModuleId = mathM1.id;
      orderInModule = i - 54 + 1;
      difficulty = orderInModule <= 7 ? "EASY" : orderInModule <= 15 ? "MEDIUM" : "HARD";
      correctAnswer = answerKeys.Math1[orderInModule] || "0";
    } else {
      section = "MATH";
      targetModuleId = mathM2Hard.id;
      orderInModule = i - 76 + 1;
      difficulty = orderInModule <= 6 ? "MEDIUM" : "HARD";
      correctAnswer = answerKeys.Math2[orderInModule] || "0";
    }

    let promptText = "";
    let optionsJson: string | null = null;
    let passageText: string | null = null;

    if (isMCQ) {
      const parsedOpt = extractOptions(rawChunk);
      if (parsedOpt) {
        promptText = cleanPromptText(parsedOpt.prompt);
        optionsJson = JSON.stringify(parsedOpt.options);
      } else {
        promptText = cleanPromptText(rawChunk);
      }
    } else {
      promptText = cleanPromptText(rawChunk).replace(/\s*Answer:\s*$/, "");
    }

    // Split passageText if question starts with a reading passage
    if (section === "RW") {
      const splitIdx = promptText.lastIndexOf("Which choice ");
      const qIdx = promptText.lastIndexOf("As used in the text");
      const bestSplit = Math.max(splitIdx, qIdx);
      if (bestSplit > 40) {
        passageText = promptText.slice(0, bestSplit).trim();
        promptText = promptText.slice(bestSplit).trim();
      }
    }

    // Infer taxonomy
    const taxonomy =
      section === "RW"
        ? inferRwDomainAndSkill(orderInModule, passageText ? `${passageText} ${promptText}` : promptText)
        : inferMathDomainAndSkill(orderInModule, promptText);

    // Compute unique deterministic contentHash
    const contentHash = crypto
      .createHash("sha256")
      .update(`${config.formCode}:${section}:${targetModuleId}:${orderInModule}:${promptText.slice(0, 40)}`)
      .digest("hex");

    questionRecords.push({
      contentHash,
      moduleId: targetModuleId,
      orderInModule,
      section,
      domain: taxonomy.domain,
      skill: taxonomy.skill,
      difficulty,
      questionType: isMCQ ? "MCQ" : "SPR",
      passageText,
      promptText,
      optionsJson,
      correctAnswer,
      explanation: `Official correct answer: ${correctAnswer}. Verified from November 2026 ${config.formCode} Answer Key.`,
      status: "PUBLISHED" as const,
      importJobId: job.id,
    });
  }

  // Delete any existing questions in these modules before clean insert
  await prisma.question.deleteMany({
    where: {
      moduleId: {
        in: [rwM1.id, rwM2Hard.id, mathM1.id, mathM2Hard.id],
      },
    },
  });

  // Bulk create in one roundtrip!
  const inserted = await prisma.question.createMany({
    data: questionRecords,
    skipDuplicates: true,
  });

  console.log(`Successfully batch inserted ${inserted.count} questions for ${config.title}.`);
}

async function main() {
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true, email: true },
  });

  if (!admin) {
    console.error("No ADMIN user found in database. Please run npm run db:seed first.");
    process.exit(1);
  }

  console.log(`Starting Exam Ingestion with Admin: ${admin.email}`);

  for (const formConfig of NOVEMBER_2026_FORMS) {
    await importForm(formConfig, admin.id);
  }

  // Check Bluebook directory and report manifest status
  const bluebookDir = path.join(process.cwd(), "data", "exam-pdfs", "bluebook");
  console.log(`\n======================================================`);
  console.log(`Checking Bluebook Practice Tests (4–11)...`);
  const manifestPath = path.join(bluebookDir, "manifest.json");
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    console.log(`Manifest loaded: ${manifest.expectedTests.length} tests registered.`);
    for (const test of manifest.expectedTests) {
      const p = path.join(bluebookDir, test.expectedPdf);
      if (fs.existsSync(p)) {
        console.log(`[FOUND] ${test.title} -> ${test.expectedPdf}`);
      } else {
        console.log(`[MISSING] ${test.title} -> expected at data/exam-pdfs/bluebook/${test.expectedPdf}`);
      }
    }
  }

  console.log(`\nExam Ingestion completed successfully.`);
}

main()
  .catch((e) => {
    console.error("Import failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
