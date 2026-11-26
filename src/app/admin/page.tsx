"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";
import { MathMarkdown } from "@/components/MathMarkdown";
import { MATH_DOMAINS, RW_DOMAINS } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface AdminModule {
  id: string;
  section: string;
  moduleNumber: number;
  difficultyTier: string;
  _count: { questions: number };
}

interface AdminExam {
  id: string;
  title: string;
  description: string;
  isPublished: boolean;
  isDiagnostic: boolean;
  modules: AdminModule[];
  _count: { attempts: number };
}

interface AdminQuestion {
  id: string;
  section: string;
  domain: string;
  skill: string;
  difficulty: string;
  questionType: string;
  promptText: string;
  correctAnswer: string;
  status?: string;
  module: {
    section: string;
    moduleNumber: number;
    difficultyTier: string;
    exam: { title: string };
  } | null;
}

const SAMPLE_BULK_JSON = `[
  {
    "section": "MATH",
    "domain": "Algebra",
    "skill": "Linear equations in one variable",
    "difficulty": "MEDIUM",
    "questionType": "SPR",
    "promptText": "If $4x - 9 = 19$, what is the value of $x$?",
    "correctAnswer": "7",
    "explanation": "Add 9 to both sides: $4x = 28 \\\\implies x = 7$."
  }
]`;

export default function AdminPage() {
  const [tab, setTab] = useState<"exams" | "editor" | "bulk" | "bank">("exams");
  const [exams, setExams] = useState<AdminExam[]>([]);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  // New exam form
  const [examTitle, setExamTitle] = useState("");
  const [examDesc, setExamDesc] = useState("");
  const [examPublished, setExamPublished] = useState(true);
  const [creatingExam, setCreatingExam] = useState(false);

  // Question editor state
  const [qModuleId, setQModuleId] = useState<string>("");
  const [qSection, setQSection] = useState<"RW" | "MATH">("MATH");
  const [qDomain, setQDomain] = useState<string>(MATH_DOMAINS[0]);
  const [qSkill, setQSkill] = useState("");
  const [qDifficulty, setQDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [qType, setQType] = useState<"MCQ" | "SPR">("MCQ");
  const [qPassage, setQPassage] = useState("");
  const [qImageUrl, setQImageUrl] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptA, setQOptA] = useState("");
  const [qOptB, setQOptB] = useState("");
  const [qOptC, setQOptC] = useState("");
  const [qOptD, setQOptD] = useState("");
  const [qCorrect, setQCorrect] = useState("A");
  const [qExplanation, setQExplanation] = useState("");
  const [editorMsg, setEditorMsg] = useState<string | null>(null);
  const [savingQ, setSavingQ] = useState(false);

  // Bulk importer state
  const [bulkModuleId, setBulkModuleId] = useState<string>("");
  const [bulkJson, setBulkJson] = useState(SAMPLE_BULK_JSON);
  const [bulkResult, setBulkResult] = useState<{
    ok: boolean;
    message: string;
    issues?: Array<{ path: string; message: string }>;
  } | null>(null);
  const [importingBulk, setImportingBulk] = useState(false);
  const [bankStatus, setBankStatus] = useState<"ALL" | "DRAFT" | "PUBLISHED" | "ARCHIVED">("ALL");

  const loadAll = useCallback(async () => {
    setLoading(true);
    const qUrl =
      bankStatus === "ALL"
        ? "/api/admin/questions"
        : `/api/admin/questions?status=${bankStatus}`;
    const [eRes, qRes] = await Promise.all([
      fetch("/api/admin/exams", { cache: "no-store" }),
      fetch(qUrl, { cache: "no-store" }),
    ]);
    if (eRes.ok) {
      const eData = await eRes.json();
      setExams(eData.exams ?? []);
    }
    if (qRes.ok) {
      const qData = await qRes.json();
      setQuestions(qData.questions ?? []);
    }
    setLoading(false);
  }, [bankStatus]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setCreatingExam(true);
    const res = await fetch("/api/admin/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: examTitle,
        description: examDesc,
        isPublished: examPublished,
      }),
    });
    setCreatingExam(false);
    if (res.ok) {
      setExamTitle("");
      setExamDesc("");
      await loadAll();
    }
  }

  async function togglePublish(exam: AdminExam) {
    await fetch("/api/admin/exams", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examId: exam.id, isPublished: !exam.isPublished }),
    });
    await loadAll();
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const data = await res.json();
      setQImageUrl(data.url);
    }
  }

  async function handleCreateQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSavingQ(true);
    setEditorMsg(null);

    const payload = {
      moduleId: qModuleId || null,
      section: qSection,
      domain: qDomain,
      skill: qSkill,
      difficulty: qDifficulty,
      questionType: qType,
      passageText: qPassage.trim() || null,
      imageUrl: qImageUrl.trim() || null,
      promptText: qPrompt,
      options:
        qType === "MCQ"
          ? [
              { label: "A", text: qOptA },
              { label: "B", text: qOptB },
              { label: "C", text: qOptC },
              { label: "D", text: qOptD },
            ]
          : undefined,
      correctAnswer: qCorrect,
      explanation: qExplanation,
    };

    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setSavingQ(false);

    if (!res.ok) {
      setEditorMsg(`Error: ${data.error ?? "Validation failed"}`);
      return;
    }

    setEditorMsg("Question saved successfully!");
    setQPrompt("");
    setQPassage("");
    setQOptA("");
    setQOptB("");
    setQOptC("");
    setQOptD("");
    setQExplanation("");
    await loadAll();
  }

  async function handleBulkImport() {
    setImportingBulk(true);
    setBulkResult(null);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(bulkJson);
    } catch {
      setBulkResult({ ok: false, message: "Invalid JSON syntax." });
      setImportingBulk(false);
      return;
    }

    const questionsArr = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
    const res = await fetch("/api/admin/questions/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        moduleId: bulkModuleId || null,
        questions: questionsArr,
      }),
    });
    const data = await res.json();
    setImportingBulk(false);

    if (!res.ok) {
      setBulkResult({
        ok: false,
        message: data.error ?? "Import failed",
        issues: data.issues,
      });
      return;
    }

    setBulkResult({
      ok: true,
      message: `Successfully imported ${data.insertedCount} question(s)!`,
    });
    await loadAll();
  }

  async function handleDeleteQuestion(id: string) {
    await fetch(`/api/admin/questions?id=${id}`, { method: "DELETE" });
    await loadAll();
  }

  function handleDuplicateQuestion(q: AdminQuestion) {
    setQSection(q.section === "RW" ? "RW" : "MATH");
    setQDomain(q.domain);
    setQSkill(q.skill);
    setQDifficulty(
      q.difficulty === "EASY" || q.difficulty === "HARD" ? q.difficulty : "MEDIUM"
    );
    setQType(q.questionType === "SPR" ? "SPR" : "MCQ");
    setQPrompt(`${q.promptText} (Copy)`);
    setQCorrect(q.correctAnswer);
    setEditorMsg("Duplicated into editor. Review options/explanation and save.");
    setTab("editor");
  }

  async function handleBulkStatusChange(
    questionIds: string[],
    status: "PUBLISHED" | "DRAFT" | "ARCHIVED"
  ) {
    if (questionIds.length === 0) return;
    await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionIds, status }),
    });
    await loadAll();
  }

  const allModules = exams.flatMap((ex) =>
    ex.modules.map((m) => ({
      id: m.id,
      label: `${ex.title} — ${m.section} M${m.moduleNumber} (${m.difficultyTier})`,
    }))
  );

  const domainOptions = qSection === "RW" ? [...RW_DOMAINS] : [...MATH_DOMAINS];

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-slate-900">
              Admin CMS &amp; Question Importer
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Manage adaptive exams, author KaTeX questions with live preview, or bulk import JSON.
            </p>
          </div>

          <div className="liquid-glass flex flex-wrap gap-1.5 rounded-full p-1.5">
            {(
              [
                { id: "exams", label: "Exams & Modules" },
                { id: "editor", label: "Question Editor" },
                { id: "bulk", label: "JSON Bulk Importer" },
                { id: "bank", label: `Question Bank (${questions.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "spring-pill rounded-full px-4 py-2 text-xs font-semibold",
                  tab === t.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white/70"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <AdminNav />

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
          </div>
        ) : tab === "exams" ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleCreateExam}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-bold text-slate-900">
                Create Adaptive Exam
              </h2>
              <p className="text-xs text-slate-500">
                Automatically generates all 6 required adaptive modules (RW M1/M2E/M2H &amp; Math M1/M2E/M2H).
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Exam Title
                </label>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="Official-Style Practice Test 2"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={examDesc}
                  onChange={(e) => setExamDesc(e.target.value)}
                  placeholder="Full-length adaptive Digital SAT simulation..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={examPublished}
                  onChange={(e) => setExamPublished(e.target.checked)}
                />
                Publish immediately to students
              </label>

              <button
                type="submit"
                disabled={creatingExam}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                Create Exam + 6 Modules
              </button>
            </form>

            <div className="space-y-4 lg:col-span-2">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {ex.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{ex.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePublish(ex)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold",
                        ex.isPublished
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-300 bg-slate-50 text-slate-700"
                      )}
                    >
                      {ex.isPublished ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Draft
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ex.modules.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <p className="font-bold text-slate-800">
                          {m.section} M{m.moduleNumber} ({m.difficultyTier})
                        </p>
                        <p className="text-slate-500">
                          {m._count.questions} questions
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : tab === "editor" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Left Form */}
            <form
              onSubmit={handleCreateQuestion}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-base font-bold text-slate-900">
                Create Question
              </h2>

              {editorMsg && (
                <div
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-medium",
                    editorMsg.startsWith("Error")
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  )}
                >
                  {editorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Assign to Module (or leave as Standalone Practice Bank)
                </label>
                <select
                  value={qModuleId}
                  onChange={(e) => setQModuleId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="">Standalone Practice Bank</option>
                  {allModules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Section
                  </label>
                  <select
                    value={qSection}
                    onChange={(e) => {
                      const sec = e.target.value as "RW" | "MATH";
                      setQSection(sec);
                      setQDomain(sec === "RW" ? RW_DOMAINS[0] : MATH_DOMAINS[0]);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="RW">Reading &amp; Writing</option>
                    <option value="MATH">Math</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Domain
                  </label>
                  <select
                    value={qDomain}
                    onChange={(e) => setQDomain(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {domainOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Skill
                  </label>
                  <input
                    type="text"
                    required
                    value={qSkill}
                    onChange={(e) => setQSkill(e.target.value)}
                    placeholder="e.g., Circles"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Difficulty
                  </label>
                  <select
                    value={qDifficulty}
                    onChange={(e) =>
                      setQDifficulty(e.target.value as "EASY" | "MEDIUM" | "HARD")
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Type
                  </label>
                  <select
                    value={qType}
                    onChange={(e) => {
                      const t = e.target.value as "MCQ" | "SPR";
                      setQType(t);
                      setQCorrect(t === "MCQ" ? "A" : "");
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="MCQ">MCQ</option>
                    <option value="SPR">SPR (Grid-In)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Passage Text (Optional, Markdown + LaTeX)
                </label>
                <textarea
                  rows={3}
                  value={qPassage}
                  onChange={(e) => setQPassage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Diagram Image (Upload or URL)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={qImageUrl}
                    onChange={(e) => setQImageUrl(e.target.value)}
                    placeholder="/uploads/diagram.png or https://..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Prompt Text (Markdown + LaTeX $...$ / $$...$$)
                </label>
                <textarea
                  required
                  rows={3}
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="If $2x + 5 = 17$, what is $x$?"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {qType === "MCQ" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={qOptA}
                    onChange={(e) => setQOptA(e.target.value)}
                    placeholder="Option A"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={qOptB}
                    onChange={(e) => setQOptB(e.target.value)}
                    placeholder="Option B"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={qOptC}
                    onChange={(e) => setQOptC(e.target.value)}
                    placeholder="Option C"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={qOptD}
                    onChange={(e) => setQOptD(e.target.value)}
                    placeholder="Option D"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Correct Answer{" "}
                  {qType === "MCQ"
                    ? "(A, B, C, or D)"
                    : "(Pipe-delimited equivalents, e.g. 1/2|0.5|.5)"}
                </label>
                <input
                  required
                  value={qCorrect}
                  onChange={(e) => setQCorrect(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Step-by-Step Explanation (LaTeX supported)
                </label>
                <textarea
                  required
                  rows={3}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={savingQ}
                className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {savingQ ? "Saving..." : "Save Question"}
              </button>
            </form>

            {/* Right Live KaTeX Preview */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Live KaTeX + Markdown Preview
              </h2>

              {qImageUrl && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qImageUrl}
                    alt="Preview"
                    className="mx-auto max-h-48 object-contain"
                  />
                </div>
              )}

              {qPassage && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 font-serif text-sm">
                  <MathMarkdown content={qPassage} />
                </div>
              )}

              <div className="rounded-lg border border-slate-200 p-4 text-sm">
                <p className="mb-1 text-[11px] font-bold uppercase text-slate-400">
                  Prompt
                </p>
                <MathMarkdown content={qPrompt || "*Prompt preview will appear here...*"} />
              </div>

              {qType === "MCQ" && (
                <div className="space-y-2 text-sm">
                  {[
                    { label: "A", text: qOptA },
                    { label: "B", text: qOptB },
                    { label: "C", text: qOptC },
                    { label: "D", text: qOptD },
                  ].map((o) => (
                    <div
                      key={o.label}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <span className="font-bold">{o.label}.</span>
                      <MathMarkdown content={o.text || "..."} />
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-4 text-sm">
                <p className="mb-1 text-[11px] font-bold uppercase text-blue-700">
                  Explanation Preview
                </p>
                <MathMarkdown
                  content={qExplanation || "*Explanation preview will appear here...*"}
                />
              </div>
            </div>
          </div>
        ) : tab === "bulk" ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <FileJson className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">
                JSON Bulk Question Importer (Zod-Validated)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Target Module (Optional)
              </label>
              <select
                value={bulkModuleId}
                onChange={(e) => setBulkModuleId(e.target.value)}
                className="mt-1 w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Standalone Practice Bank</option>
                {allModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={14}
              value={bulkJson}
              onChange={(e) => setBulkJson(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-4 font-mono text-xs text-slate-100"
            />

            {bulkResult && (
              <div
                className={cn(
                  "rounded-lg border p-3 text-xs",
                  bulkResult.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                )}
              >
                <p className="flex items-center gap-1.5 font-bold">
                  {bulkResult.ok && <CheckCircle2 className="h-4 w-4" />}
                  {bulkResult.message}
                </p>
                {bulkResult.issues && (
                  <ul className="mt-2 list-disc pl-5 space-y-0.5">
                    {bulkResult.issues.map((iss, i) => (
                      <li key={i}>
                        <strong>{iss.path || "root"}:</strong> {iss.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={importingBulk}
              onClick={handleBulkImport}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              {importingBulk && <Loader2 className="h-4 w-4 animate-spin" />}
              Validate &amp; Import Questions
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Question Bank ({questions.length} shown)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBankStatus(st)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold border",
                      bankStatus === st
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    {st}
                  </button>
                ))}
                {questions.some((q) => q.status === "DRAFT") && (
                  <button
                    type="button"
                    onClick={() =>
                      handleBulkStatusChange(
                        questions.filter((q) => q.status === "DRAFT").map((q) => q.id),
                        "PUBLISHED"
                      )
                    }
                    className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Publish Visible Drafts
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-4">Section</th>
                    <th className="py-2 pr-4">Domain / Skill</th>
                    <th className="py-2 pr-4">Assignment</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Prompt</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q) => (
                    <tr key={q.id}>
                      <td className="py-2.5 pr-4 font-bold">{q.section}</td>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-slate-900">{q.domain}</p>
                        <p className="text-slate-500">{q.skill}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {q.module
                          ? `${q.module.exam.title} (${q.module.section} M${q.module.moduleNumber} ${q.module.difficultyTier})`
                          : "Practice Bank"}
                      </td>
                      <td className="py-2.5 pr-4">
                        {q.questionType} • {q.difficulty}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            q.status === "DRAFT"
                              ? "bg-amber-100 text-amber-800"
                              : q.status === "ARCHIVED"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-emerald-100 text-emerald-800"
                          )}
                        >
                          {q.status ?? "PUBLISHED"}
                        </span>
                      </td>
                      <td className="max-w-xs truncate py-2.5 pr-4 text-slate-700">
                        {q.promptText}
                      </td>
                      <td className="py-2.5 flex items-center gap-1">
                        {q.status === "DRAFT" && (
                          <button
                            type="button"
                            onClick={() => handleBulkStatusChange([q.id], "PUBLISHED")}
                            className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDuplicateQuestion(q)}
                          className="rounded p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                          title="Duplicate question into editor"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete question"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
