import Papa from "papaparse";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-utils";
import { SAT_TAXONOMY, type SatSection } from "@/lib/sat-taxonomy";
import { parseNumericOrFraction } from "@/lib/scoring";
import { computeQuestionContentHash } from "@/lib/content-hash";

export type ImportFormat = "JSON" | "CSV";
export type ImportTargetStatus = "DRAFT" | "PUBLISHED";

const optionSchema = z.object({
  label: z.string().min(1),
  text: z.string().min(1),
});

export interface NormalizedImportQuestion {
  rowNumber: number;
  section: SatSection;
  domain: string;
  skill: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  questionType: "MCQ" | "SPR";
  passageText: string | null;
  imageUrl: string | null;
  promptText: string;
  optionsJson: string | null;
  correctAnswer: string;
  explanation: string;
  contentHash: string;
}

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ImportValidationResult {
  format: ImportFormat;
  totalRows: number;
  validCount: number;
  duplicateInFileCount: number;
  duplicateInDbCount: number;
  errorCount: number;
  errors: ImportRowError[];
  previewSample: Array<{
    rowNumber: number;
    section: SatSection;
    domain: string;
    skill: string;
    difficulty: string;
    questionType: string;
    passageText: string | null;
    promptText: string;
    correctAnswer: string;
    explanation: string;
  }>;
  validQuestions: NormalizedImportQuestion[];
}

function getField(
  raw: Record<string, unknown>,
  keys: string[]
): unknown {
  for (const k of keys) {
    if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== "") {
      return raw[k];
    }
  }
  return undefined;
}

function parseRawRows(content: string, format: ImportFormat): Record<string, unknown>[] {
  if (format === "JSON") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new ApiError("INVALID_JSON", "Uploaded JSON is malformed.", 400);
    }
    if (!Array.isArray(parsed)) {
      throw new ApiError(
        "INVALID_JSON",
        "JSON payload must be an array of question objects.",
        400
      );
    }
    return parsed.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null
    );
  }

  const csv = Papa.parse<Record<string, unknown>>(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  if (csv.errors.length > 0 && csv.data.length === 0) {
    throw new ApiError(
      "INVALID_CSV",
      `CSV parse error: ${csv.errors[0].message}`,
      400
    );
  }

  return csv.data;
}

function normalizeOptions(
  raw: Record<string, unknown>,
  questionType: "MCQ" | "SPR"
): { ok: true; optionsJson: string | null } | { ok: false; error: string } {
  if (questionType === "SPR") {
    return { ok: true, optionsJson: null };
  }

  const rawOptions = getField(raw, ["options", "optionsJson", "choices"]);
  if (rawOptions !== undefined) {
    let parsedOptions: unknown = rawOptions;
    if (typeof rawOptions === "string") {
      try {
        parsedOptions = JSON.parse(rawOptions);
      } catch {
        return { ok: false, error: "options must be valid JSON array" };
      }
    }
    const result = z.array(optionSchema).min(4).max(5).safeParse(parsedOptions);
    if (!result.success) {
      return {
        ok: false,
        error: "MCQ options must be an array of 4 objects with { label, text }",
      };
    }
    return { ok: true, optionsJson: JSON.stringify(result.data) };
  }

  const optA = getField(raw, ["optionA", "option_a", "A"]);
  const optB = getField(raw, ["optionB", "option_b", "B"]);
  const optC = getField(raw, ["optionC", "option_c", "C"]);
  const optD = getField(raw, ["optionD", "option_d", "D"]);

  if (optA && optB && optC && optD) {
    const arr = [
      { label: "A", text: String(optA).trim() },
      { label: "B", text: String(optB).trim() },
      { label: "C", text: String(optC).trim() },
      { label: "D", text: String(optD).trim() },
    ];
    return { ok: true, optionsJson: JSON.stringify(arr) };
  }

  return {
    ok: false,
    error: "MCQ questions require 4 options (options array or optionA..optionD).",
  };
}

export async function validateImportPayload(params: {
  content: string;
  format: ImportFormat;
  maxRows?: number;
}): Promise<ImportValidationResult> {
  const rows = parseRawRows(params.content, params.format);
  const maxRows = params.maxRows ?? 2000;

  if (rows.length === 0) {
    throw new ApiError("EMPTY_IMPORT", "No question rows found in payload.", 400);
  }
  if (rows.length > maxRows) {
    throw new ApiError(
      "ROW_LIMIT_EXCEEDED",
      `Import exceeds the ${maxRows} row limit (${rows.length} rows provided).`,
      400
    );
  }

  const errors: ImportRowError[] = [];
  const seenFileHashes = new Set<string>();
  const candidateQuestions: NormalizedImportQuestion[] = [];
  let duplicateInFileCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 1;
    const raw = rows[i];

    const sectionRaw = String(getField(raw, ["section"]) ?? "")
      .trim()
      .toUpperCase();
    if (sectionRaw !== "RW" && sectionRaw !== "MATH") {
      errors.push({ row: rowNumber, message: `Invalid section "${sectionRaw}" (must be RW or MATH).` });
      continue;
    }
    const section = sectionRaw as SatSection;

    const domain = String(getField(raw, ["domain"]) ?? "").trim();
    const domainDef = SAT_TAXONOMY[section].find((d) => d.name === domain);
    if (!domainDef) {
      errors.push({
        row: rowNumber,
        message: `Invalid domain "${domain}" for section ${section}.`,
      });
      continue;
    }

    const skill = String(getField(raw, ["skill"]) ?? "").trim();
    if (!domainDef.skills.includes(skill)) {
      errors.push({
        row: rowNumber,
        message: `Invalid skill "${skill}" for domain "${domain}".`,
      });
      continue;
    }

    const difficulty = String(getField(raw, ["difficulty"]) ?? "")
      .trim()
      .toUpperCase();
    if (difficulty !== "EASY" && difficulty !== "MEDIUM" && difficulty !== "HARD") {
      errors.push({
        row: rowNumber,
        message: `Invalid difficulty "${difficulty}" (must be EASY, MEDIUM, or HARD).`,
      });
      continue;
    }

    const questionType = String(
      getField(raw, ["questionType", "question_type", "type"]) ?? "MCQ"
    )
      .trim()
      .toUpperCase();
    if (questionType !== "MCQ" && questionType !== "SPR") {
      errors.push({
        row: rowNumber,
        message: `Invalid questionType "${questionType}" (must be MCQ or SPR).`,
      });
      continue;
    }

    const promptText = String(
      getField(raw, ["promptText", "prompt_text", "prompt"]) ?? ""
    ).trim();
    if (promptText.length < 3) {
      errors.push({ row: rowNumber, message: "promptText is required (min 3 chars)." });
      continue;
    }

    const explanation = String(getField(raw, ["explanation"]) ?? "").trim();
    if (explanation.length < 3) {
      errors.push({ row: rowNumber, message: "explanation is required (min 3 chars)." });
      continue;
    }

    const correctAnswerRaw = String(
      getField(raw, ["correctAnswer", "correct_answer", "answer"]) ?? ""
    ).trim();
    const correctAnswer =
      questionType === "MCQ" ? correctAnswerRaw.toUpperCase() : correctAnswerRaw;

    if (questionType === "MCQ") {
      if (!["A", "B", "C", "D"].includes(correctAnswer)) {
        errors.push({
          row: rowNumber,
          message: `MCQ correctAnswer "${correctAnswer}" must be A, B, C, or D.`,
        });
        continue;
      }
    } else {
      const variants = correctAnswer
        .split("|")
        .map((v) => v.trim())
        .filter(Boolean);
      if (
        variants.length === 0 ||
        variants.some((v) => parseNumericOrFraction(v) === null)
      ) {
        errors.push({
          row: rowNumber,
          message: `SPR correctAnswer "${correctAnswer}" must be a valid number, fraction, or pipe-delimited list of numbers/fractions.`,
        });
        continue;
      }
    }

    const optRes = normalizeOptions(raw, questionType);
    if (!optRes.ok) {
      errors.push({ row: rowNumber, message: optRes.error });
      continue;
    }

    const passageRaw = getField(raw, ["passageText", "passage_text", "passage"]);
    const passageText = passageRaw !== undefined ? String(passageRaw).trim() : null;
    const imageRaw = getField(raw, ["imageUrl", "image_url", "image"]);
    const imageUrl = imageRaw !== undefined ? String(imageRaw).trim() : null;

    const contentHash = computeQuestionContentHash({
      section,
      passageText,
      promptText,
      correctAnswer,
    });

    if (seenFileHashes.has(contentHash)) {
      duplicateInFileCount++;
      continue;
    }
    seenFileHashes.add(contentHash);

    candidateQuestions.push({
      rowNumber,
      section,
      domain,
      skill,
      difficulty,
      questionType,
      passageText,
      imageUrl,
      promptText,
      optionsJson: optRes.optionsJson,
      correctAnswer,
      explanation,
      contentHash,
    });
  }

  // Check database duplicates in chunks of 250 hashes
  const existingDbHashes = new Set<string>();
  const allHashes = candidateQuestions.map((q) => q.contentHash);
  for (let i = 0; i < allHashes.length; i += 250) {
    const slice = allHashes.slice(i, i + 250);
    const existing = await prisma.question.findMany({
      where: { contentHash: { in: slice } },
      select: { contentHash: true },
    });
    for (const row of existing) {
      if (row.contentHash) existingDbHashes.add(row.contentHash);
    }
  }

  const validQuestions: NormalizedImportQuestion[] = [];
  let duplicateInDbCount = 0;
  for (const q of candidateQuestions) {
    if (existingDbHashes.has(q.contentHash)) {
      duplicateInDbCount++;
    } else {
      validQuestions.push(q);
    }
  }

  return {
    format: params.format,
    totalRows: rows.length,
    validCount: validQuestions.length,
    duplicateInFileCount,
    duplicateInDbCount,
    errorCount: errors.length,
    errors: errors.slice(0, 100),
    previewSample: validQuestions.slice(0, 10).map((q) => ({
      rowNumber: q.rowNumber,
      section: q.section,
      domain: q.domain,
      skill: q.skill,
      difficulty: q.difficulty,
      questionType: q.questionType,
      passageText: q.passageText,
      promptText: q.promptText,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    })),
    validQuestions,
  };
}

export async function commitImportPayload(params: {
  content: string;
  format: ImportFormat;
  fileName: string;
  targetStatus: ImportTargetStatus;
  adminId: string;
  maxRows?: number;
}) {
  const validation = await validateImportPayload({
    content: params.content,
    format: params.format,
    maxRows: params.maxRows,
  });

  const job = await prisma.questionImportJob.create({
    data: {
      uploadedById: params.adminId,
      filename: params.fileName,
      sourceFormat: params.format,
      totalRows: validation.totalRows,
      insertedCount: 0,
      skippedDuplicates: validation.duplicateInFileCount + validation.duplicateInDbCount,
      failedCount: validation.errorCount,
      errorSummaryJson:
        validation.errors.length > 0 ? JSON.stringify(validation.errors) : null,
      status: "PROCESSING",
    },
  });

  try {
    let insertedCount = 0;
    const CHUNK_SIZE = 100;

    for (let i = 0; i < validation.validQuestions.length; i += CHUNK_SIZE) {
      const chunk = validation.validQuestions.slice(i, i + CHUNK_SIZE);
      const res = await prisma.question.createMany({
        data: chunk.map((q) => ({
          section: q.section,
          domain: q.domain,
          skill: q.skill,
          difficulty: q.difficulty,
          questionType: q.questionType,
          passageText: q.passageText,
          imageUrl: q.imageUrl,
          promptText: q.promptText,
          optionsJson: q.optionsJson,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          contentHash: q.contentHash,
          status: params.targetStatus,
          importJobId: job.id,
        })),
      });
      insertedCount += res.count;
    }

    const updatedJob = await prisma.questionImportJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        insertedCount,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        actorId: params.adminId,
        action: "BULK_IMPORT_COMMIT",
        targetType: "QuestionImportJob",
        targetId: job.id,
        metadataJson: JSON.stringify({
          fileName: params.fileName,
          format: params.format,
          targetStatus: params.targetStatus,
          insertedCount,
          skippedDuplicates: updatedJob.skippedDuplicates,
          failedCount: updatedJob.failedCount,
        }),
      },
    });

    return {
      job: updatedJob,
      validation: {
        totalRows: validation.totalRows,
        insertedCount,
        duplicateInFileCount: validation.duplicateInFileCount,
        duplicateInDbCount: validation.duplicateInDbCount,
        errorCount: validation.errorCount,
        errors: validation.errors,
      },
    };
  } catch (err) {
    await prisma.questionImportJob.update({
      where: { id: job.id },
      data: { status: "FAILED" },
    });
    throw err;
  }
}

export async function rollbackImportJob(jobId: string, adminId: string) {
  const job = await prisma.questionImportJob.findUnique({
    where: { id: jobId },
  });
  if (!job) {
    throw new ApiError("NOT_FOUND", "Import job not found.", 404);
  }
  if (job.status === "ROLLED_BACK") {
    throw new ApiError(
      "ALREADY_ROLLED_BACK",
      "This import job has already been rolled back.",
      400
    );
  }

  const deleted = await prisma.$transaction(async (tx) => {
    const res = await tx.question.deleteMany({
      where: { importJobId: jobId },
    });

    const updated = await tx.questionImportJob.update({
      where: { id: jobId },
      data: { status: "ROLLED_BACK" },
    });

    await tx.adminAuditLog.create({
      data: {
        actorId: adminId,
        action: "BULK_IMPORT_ROLLBACK",
        targetType: "QuestionImportJob",
        targetId: jobId,
        metadataJson: JSON.stringify({
          filename: job.filename,
          deletedCount: res.count,
        }),
      },
    });

    return { deletedCount: res.count, job: updated };
  });

  return deleted;
}

export async function listImportJobs(limit = 30) {
  return prisma.questionImportJob.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      uploadedBy: { select: { id: true, name: true, email: true } },
    },
  });
}
