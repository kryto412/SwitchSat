"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  RotateCcw,
  Upload,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";
import { MathMarkdown } from "@/components/MathMarkdown";

interface PreviewQuestion {
  rowNumber: number;
  section: "RW" | "MATH";
  domain: string;
  skill: string;
  difficulty: string;
  questionType: string;
  passageText: string | null;
  promptText: string;
  correctAnswer: string;
  explanation: string;
}

interface ValidationSummary {
  format: "JSON" | "CSV";
  totalRows: number;
  validCount: number;
  duplicateInFileCount: number;
  duplicateInDbCount: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
  previewSample: PreviewQuestion[];
}

interface ImportJob {
  id: string;
  filename: string;
  sourceFormat: string;
  totalRows: number;
  insertedCount: number;
  skippedDuplicates: number;
  failedCount: number;
  status: string;
  createdAt: string;
  uploadedBy?: { name: string | null; email: string };
}

const JSON_TEMPLATE = JSON.stringify(
  [
    {
      section: "MATH",
      domain: "Algebra",
      skill: "Linear equations in one variable",
      difficulty: "MEDIUM",
      questionType: "MCQ",
      promptText: "If $3x - 7 = 11$, what is the value of $x$?",
      options: [
        { label: "A", text: "$4$" },
        { label: "B", text: "$6$" },
        { label: "C", text: "$8$" },
        { label: "D", text: "$18$" },
      ],
      correctAnswer: "B",
      explanation: "Add 7 to both sides to get $3x = 18$, then divide by 3 to obtain $x = 6$.",
    },
  ],
  null,
  2
);

const CSV_TEMPLATE = [
  "section,domain,skill,difficulty,questionType,passageText,promptText,optionA,optionB,optionC,optionD,correctAnswer,explanation",
  '"MATH","Algebra","Linear equations in one variable","MEDIUM","MCQ","","If $3x - 7 = 11$, what is the value of $x$?","$4$","$6$","$8$","$18$","B","Add 7 to both sides to get $3x = 18$, then divide by 3 to get $x = 6$."',
].join("\n");

export default function AdminImportPage() {
  const [format, setFormat] = useState<"JSON" | "CSV">("JSON");
  const [targetStatus, setTargetStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [fileName, setFileName] = useState("manual-paste.json");
  const [content, setContent] = useState("");
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationSummary | null>(null);
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function loadJobs() {
    try {
      const res = await fetch("/api/admin/import/jobs");
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs ?? []);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadJobs();
  }, []);

  function downloadTemplate(kind: "JSON" | "CSV") {
    const blob = new Blob([kind === "JSON" ? JSON_TEMPLATE : CSV_TEMPLATE], {
      type: kind === "JSON" ? "application/json" : "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = kind === "JSON" ? "switchprep-template.json" : "switchprep-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.name.toLowerCase().endsWith(".csv")) setFormat("CSV");
    else if (file.name.toLowerCase().endsWith(".json")) setFormat("JSON");
    const text = await file.text();
    setContent(text);
    setValidation(null);
    setBanner(null);
  }

  async function handleValidate() {
    if (!content.trim()) {
      setBanner({ type: "err", text: "Upload a file or paste JSON/CSV content first." });
      return;
    }
    setValidating(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/import/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, format }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error ?? "Validation failed." });
        setValidation(null);
      } else {
        setValidation(data);
      }
    } catch {
      setBanner({ type: "err", text: "Network error during validation." });
    } finally {
      setValidating(false);
    }
  }

  async function handleCommit() {
    if (!content.trim()) return;
    setCommitting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, format, fileName, targetStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error ?? "Import commit failed." });
      } else {
        setBanner({
          type: "ok",
          text: `Imported ${data.validation.insertedCount} questions (${data.validation.duplicateInFileCount + data.validation.duplicateInDbCount} duplicates skipped, ${data.validation.errorCount} errors).`,
        });
        setValidation(null);
        await loadJobs();
      }
    } catch {
      setBanner({ type: "err", text: "Network error committing import." });
    } finally {
      setCommitting(false);
    }
  }

  async function handleRollback(jobId: string) {
    setRollingBackId(jobId);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/import/${jobId}/rollback`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error ?? "Rollback failed." });
      } else {
        setBanner({
          type: "ok",
          text: `Rolled back import job: deleted ${data.deletedCount} questions.`,
        });
        await loadJobs();
      }
    } catch {
      setBanner({ type: "err", text: "Network error during rollback." });
    } finally {
      setRollingBackId(null);
    }
  }

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
              Bulk Question Importer
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Validate, deduplicate, and import up to 2,000 SAT questions per batch with KaTeX preview and one-click rollback.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadTemplate("JSON")}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/85 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5" />
              JSON Template
            </button>
            <button
              type="button"
              onClick={() => downloadTemplate("CSV")}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-zinc-950/85 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5" />
              CSV Template
            </button>
          </div>
        </div>

        <AdminNav />

        {banner && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              banner.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {banner.text}
          </div>
        )}

        <div className="liquid-glass rounded-[28px] p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as "JSON" | "CSV")}
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-950/85 px-3 py-2 text-sm font-medium"
              >
                <option value="JSON">JSON Array</option>
                <option value="CSV">CSV Spreadsheet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                Target Status
              </label>
              <select
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value as "DRAFT" | "PUBLISHED")}
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-950/85 px-3 py-2 text-sm font-medium"
              >
                <option value="DRAFT">DRAFT (Review Queue)</option>
                <option value="PUBLISHED">PUBLISHED (Live Immediately)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                Upload File (.json / .csv)
              </label>
              <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-zinc-950/75 px-3 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10">
                <Upload className="h-4 w-4 text-white" />
                <span className="truncate">{fileName}</span>
                <input
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Payload ({format})
            </label>
            <textarea
              rows={8}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setValidation(null);
              }}
              placeholder={format === "JSON" ? JSON_TEMPLATE : CSV_TEMPLATE}
              className="mt-1.5 w-full rounded-2xl border border-white/15 bg-zinc-950/85 p-4 font-mono text-xs text-zinc-200 focus:border-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleValidate}
              disabled={validating || committing}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
            >
              {validating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileUp className="h-4 w-4" />
              )}
              Dry-Run Validate
            </button>

            {validation && validation.validCount > 0 && (
              <button
                type="button"
                onClick={handleCommit}
                disabled={committing}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
              >
                {committing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Commit {validation.validCount} Questions as {targetStatus}
              </button>
            )}
          </div>
        </div>

        {validation && (
          <div className="liquid-glass rounded-[28px] p-6 space-y-5">
            <h2 className="text-lg font-bold text-white">
              Dry-Run Validation Summary
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-2xl bg-zinc-950/80 p-3">
                <p className="text-[11px] font-bold uppercase text-zinc-400">Total Rows</p>
                <p className="mt-1 text-2xl font-bold text-white">{validation.totalRows}</p>
              </div>
              <div className="rounded-2xl bg-emerald-500/10 p-3">
                <p className="text-[11px] font-bold uppercase text-emerald-300">Valid New</p>
                <p className="mt-1 text-2xl font-bold text-emerald-300">{validation.validCount}</p>
              </div>
              <div className="rounded-2xl bg-amber-500/10 p-3">
                <p className="text-[11px] font-bold uppercase text-amber-300">File Dupes</p>
                <p className="mt-1 text-2xl font-bold text-amber-300">{validation.duplicateInFileCount}</p>
              </div>
              <div className="rounded-2xl bg-amber-500/10 p-3">
                <p className="text-[11px] font-bold uppercase text-amber-300">DB Dupes</p>
                <p className="mt-1 text-2xl font-bold text-amber-300">{validation.duplicateInDbCount}</p>
              </div>
              <div className="rounded-2xl bg-red-500/10 p-3">
                <p className="text-[11px] font-bold uppercase text-red-300">Errors</p>
                <p className="mt-1 text-2xl font-bold text-red-300">{validation.errorCount}</p>
              </div>
            </div>

            {validation.errors.length > 0 && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-red-300">
                  <AlertTriangle className="h-4 w-4" />
                  Row Validation Errors (first {validation.errors.length})
                </p>
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-red-300">
                  {validation.errors.map((err, i) => (
                    <li key={i}>
                      Row {err.row}: {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {validation.previewSample.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-zinc-200">
                  Preview Sample (first {validation.previewSample.length} valid questions with KaTeX)
                </h3>
                <div className="space-y-3">
                  {validation.previewSample.map((q) => (
                    <div key={q.rowNumber} className="rounded-2xl border border-white/10 bg-zinc-950/85 p-4 text-sm">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-400">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-black">
                          Row {q.rowNumber}
                        </span>
                        <span>{q.section}</span>
                        <span>•</span>
                        <span>{q.domain}</span>
                        <span>•</span>
                        <span>{q.skill}</span>
                        <span>•</span>
                        <span>{q.difficulty}</span>
                        <span>•</span>
                        <span>Ans: {q.correctAnswer}</span>
                      </div>
                      <div className="mt-2 text-white">
                        <MathMarkdown content={q.promptText} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="liquid-glass rounded-[28px] p-6">
          <h2 className="text-lg font-bold text-white">Import History</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-zinc-400">
                  <th className="py-2 pr-4">File</th>
                  <th className="py-2 pr-4">Format</th>
                  <th className="py-2 pr-4">Inserted</th>
                  <th className="py-2 pr-4">Dupes</th>
                  <th className="py-2 pr-4">Errors</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-zinc-400">
                      No import jobs yet.
                    </td>
                  </tr>
                ) : (
                  jobs.map((job) => (
                    <tr key={job.id}>
                      <td className="py-3 pr-4 font-medium text-white">{job.filename}</td>
                      <td className="py-3 pr-4">{job.sourceFormat}</td>
                      <td className="py-3 pr-4 font-semibold text-emerald-300">{job.insertedCount}</td>
                      <td className="py-3 pr-4">{job.skippedDuplicates}</td>
                      <td className="py-3 pr-4">{job.failedCount}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            job.status === "COMPLETED"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : job.status === "ROLLED_BACK"
                              ? "bg-white/15 text-zinc-300"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {job.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {job.status === "COMPLETED" && (
                          <button
                            type="button"
                            onClick={() => handleRollback(job.id)}
                            disabled={rollingBackId === job.id}
                            className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/15 disabled:opacity-60"
                          >
                            {rollingBackId === job.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            Rollback
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
