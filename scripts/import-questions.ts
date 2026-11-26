import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import {
  commitImportPayload,
  validateImportPayload,
  type ImportFormat,
  type ImportTargetStatus,
} from "../src/lib/services/import.service";

function parseArgs(argv: string[]) {
  let filePath = "";
  let status: ImportTargetStatus = "PUBLISHED";
  let dryRun = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--file" && argv[i + 1]) {
      filePath = argv[++i];
    } else if (arg === "--status" && argv[i + 1]) {
      const val = argv[++i].toUpperCase();
      if (val === "DRAFT" || val === "PUBLISHED") status = val;
    } else if (arg === "--dry-run") {
      dryRun = true;
    }
  }
  return { filePath, status, dryRun };
}

async function main() {
  const { filePath, status, dryRun } = parseArgs(process.argv.slice(2));
  if (!filePath) {
    console.error(
      "Usage: npm run import:questions -- --file <path.json|path.csv> [--status DRAFT|PUBLISHED] [--dry-run]"
    );
    process.exit(1);
  }

  const absPath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`File not found: ${absPath}`);
    process.exit(1);
  }

  const ext = path.extname(absPath).toLowerCase();
  const format: ImportFormat = ext === ".csv" ? "CSV" : "JSON";
  const content = fs.readFileSync(absPath, "utf8");

  if (dryRun) {
    const res = await validateImportPayload({
      content,
      format,
      maxRows: 10000,
    });
    console.log("Dry-run validation summary:", {
      format: res.format,
      totalRows: res.totalRows,
      validCount: res.validCount,
      duplicateInFileCount: res.duplicateInFileCount,
      duplicateInDbCount: res.duplicateInDbCount,
      errorCount: res.errorCount,
    });
    if (res.errors.length > 0) {
      console.log("First 10 errors:", res.errors.slice(0, 10));
    }
    return;
  }

  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true, email: true },
  });
  if (!admin) {
    console.error("No ADMIN user found in database. Run npm run db:seed first.");
    process.exit(1);
  }

  const result = await commitImportPayload({
    content,
    format,
    fileName: path.basename(absPath),
    targetStatus: status,
    adminId: admin.id,
    maxRows: 10000,
  });

  console.log("Import committed:", {
    jobId: result.job.id,
    status: result.job.status,
    insertedCount: result.validation.insertedCount,
    duplicateInFileCount: result.validation.duplicateInFileCount,
    duplicateInDbCount: result.validation.duplicateInDbCount,
    errorCount: result.validation.errorCount,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
