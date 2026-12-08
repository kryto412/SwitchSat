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
import { Button, Checkbox, Combobox, Input } from "glisse";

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

    setEditorMsg("Question saved");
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
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
              Admin CMS &amp; question importer
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Manage adaptive exams, author KaTeX questions with live preview, or bulk import JSON.
            </p>
          </div>

          <div className="liquid-glass flex flex-wrap gap-1.5 rounded-full p-1.5">
            {(
              [
                { id: "exams", label: "Exams & modules" },
                { id: "editor", label: "Question editor" },
                { id: "bulk", label: "JSON bulk importer" },
                { id: "bank", label: `Question Bank (${questions.length})` },
              ] as const
            ).map((t) => (
              <Button key={t.id} type="button" onClick={() => setTab(t.id)} variant={tab === t.id ? "filled" : "glass"} size="sm">{t.label}</Button>
            ))}
          </div>
        </div>

        <AdminNav />

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        ) : tab === "exams" ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleCreateExam}
              className="rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-bold text-white">
                Create adaptive exam
              </h2>
              <p className="text-xs text-zinc-400">
                Automatically generates all 6 required adaptive modules (RW M1/M2E/M2H &amp; Math M1/M2E/M2H).
              </p>

              <div>
                <label htmlFor="admin-exam-title" className="block text-xs font-semibold text-zinc-300">
                  Exam title
                </label>
                <Input id="admin-exam-title" type="text" required value={examTitle} placeholder="Official-style practice Test 2" onValueChange={setExamTitle} className="mt-1 w-full" />
              </div>

              <div>
                <label htmlFor="admin-description" className="block text-xs font-semibold text-zinc-300">
                  Description
                </label>
                <textarea id="admin-description"
                  required
                  rows={3}
                  value={examDesc}
                  onChange={(e) => setExamDesc(e.target.value)}
                  placeholder="Full-length adaptive Digital SAT simulation..."
                  className="glass-field mt-1 w-full px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                <Checkbox checked={examPublished} onCheckedChange={setExamPublished} />
                Publish immediately to students
              </label>

              <Button type="submit" disabled={creatingExam} variant="filled" size="lg" className="w-full" icon={<Plus />}>Create exam + 6 modules</Button>
            </form>

            <div className="space-y-4 lg:col-span-2">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {ex.title}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-400">{ex.description}</p>
                    </div>
                    <Button type="button" onClick={() => togglePublish(ex)} size="sm">{ex.isPublished ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Draft
                        </>
                      )}</Button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ex.modules.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
                      >
                        <p className="font-bold text-zinc-200">
                          {m.section} M{m.moduleNumber} ({m.difficultyTier})
                        </p>
                        <p className="text-zinc-400">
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
              className="space-y-4 rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm"
            >
              <h2 className="text-base font-bold text-white">
                Create question
              </h2>

              {editorMsg && (
                <div
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-medium",
                    editorMsg.startsWith("Error")
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  )}
                >
                  {editorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Assign to module (or leave as standalone practice bank)
                </label>
                <Combobox aria-label="Assign to module" size="sm" items={[{ value: "", label: "Standalone practice bank" }, ...allModules.map((m) => ({ value: String(m.id), label: String(m.label) }))]} value={String(qModuleId)} onValueChange={(v) => setQModuleId((v ?? ""))} className="mt-1 w-full min-w-44" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Section
                  </label>
                  <Combobox aria-label="Section" size="sm" items={[{ value: "RW", label: "Reading & Writing" }, { value: "MATH", label: "Math" }]} value={String(qSection)} onValueChange={(v) => {
                      const sec = (v ?? "") as "RW" | "MATH";
                      setQSection(sec);
                      setQDomain(sec === "RW" ? RW_DOMAINS[0] : MATH_DOMAINS[0]);
                    }} className="mt-1 w-full min-w-44" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Domain
                  </label>
                  <Combobox aria-label="Domain" size="sm" items={[...domainOptions.map((d) => ({ value: String(d), label: String(d) }))]} value={String(qDomain)} onValueChange={(v) => setQDomain((v ?? ""))} className="mt-1 w-full min-w-44" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="admin-skill" className="block text-xs font-semibold text-zinc-300">
                    Skill
                  </label>
                  <Input id="admin-skill" type="text" required value={qSkill} placeholder="e.g., circles" onValueChange={setQSkill} size="sm" className="mt-1 w-full" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Difficulty
                  </label>
                  <Combobox aria-label="Difficulty" size="sm" items={[{ value: "EASY", label: "EASY" }, { value: "MEDIUM", label: "MEDIUM" }, { value: "HARD", label: "HARD" }]} value={String(qDifficulty)} onValueChange={(v) => setQDifficulty((v ?? "") as "EASY" | "MEDIUM" | "HARD")} className="mt-1 w-full min-w-44" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Type
                  </label>
                  <Combobox aria-label="Type" size="sm" items={[{ value: "MCQ", label: "MCQ" }, { value: "SPR", label: "SPR (grid-in)" }]} value={String(qType)} onValueChange={(v) => {
                      const t = (v ?? "") as "MCQ" | "SPR";
                      setQType(t);
                      setQCorrect(t === "MCQ" ? "A" : "");
                    }} className="mt-1 w-full min-w-44" />
                </div>
              </div>

              <div>
                <label htmlFor="admin-passage-text" className="block text-xs font-semibold text-zinc-300">
                  Passage text (optional, Markdown + LaTeX)
                </label>
                <textarea id="admin-passage-text"
                  rows={3}
                  value={qPassage}
                  onChange={(e) => setQPassage(e.target.value)}
                  className="glass-field mt-1 w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Diagram image (upload or URL)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <Input type="text" aria-label="Diagram image URL" value={qImageUrl} placeholder="/uploads/diagram.png or https://..." onValueChange={setQImageUrl} size="sm" className="flex-1" />
                  <label className="lg-glass lg-button cursor-pointer" data-size="sm">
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
                <label htmlFor="admin-prompt-text" className="block text-xs font-semibold text-zinc-300">
                  Prompt text (Markdown + LaTeX $...$ / $$...$$)
                </label>
                <textarea id="admin-prompt-text"
                  required
                  rows={3}
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="If $2x + 5 = 17$, what is $x$?"
                  className="glass-field mt-1 w-full px-3 py-2 text-xs"
                />
              </div>

              {qType === "MCQ" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <Input required aria-label="Option A" value={qOptA} placeholder="Option A" onValueChange={setQOptA} size="sm" />
                  <Input required aria-label="Option B" value={qOptB} placeholder="Option B" onValueChange={setQOptB} size="sm" />
                  <Input required aria-label="Option C" value={qOptC} placeholder="Option C" onValueChange={setQOptC} size="sm" />
                  <Input required aria-label="Option D" value={qOptD} placeholder="Option D" onValueChange={setQOptD} size="sm" />
                </div>
              )}

              <div>
                <label htmlFor="admin-correct-answer" className="block text-xs font-semibold text-zinc-300">
                  Correct Answer{" "}
                  {qType === "MCQ"
                    ? "(A, B, C, or D)"
                    : "(Pipe-delimited equivalents, e.g. 1/2|0.5|.5)"}
                </label>
                <Input id="admin-correct-answer" required value={qCorrect} onValueChange={setQCorrect} size="sm" className="mt-1 w-full" />
              </div>

              <div>
                <label htmlFor="admin-step-by-step-explanation" className="block text-xs font-semibold text-zinc-300">
                  Step-by-step explanation (LaTeX supported)
                </label>
                <textarea id="admin-step-by-step-explanation"
                  required
                  rows={3}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  className="glass-field mt-1 w-full px-3 py-2 text-xs"
                />
              </div>

              <Button type="submit" disabled={savingQ} variant="filled" size="lg" className="w-full">{savingQ ? "Saving..." : "Save Question"}</Button>
            </form>

            {/* Right Live KaTeX Preview */}
            <div className="space-y-4 rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm">
              <h2 className="text-base font-bold text-white">
                Live KaTeX + Markdown preview
              </h2>

              {qImageUrl && (
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qImageUrl}
                    alt="Preview"
                    className="mx-auto max-h-48 object-contain"
                  />
                </div>
              )}

              {qPassage && (
                <div className="rounded-lg border border-white/10 bg-white/5 p-4 font-serif text-sm">
                  <MathMarkdown content={qPassage} />
                </div>
              )}

              <div className="rounded-lg border border-white/10 p-4 text-sm">
                <p className="mb-1 text-[11px] font-bold text-zinc-500">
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
                      className="flex items-start gap-2 rounded-lg border border-white/10 px-3 py-2"
                    >
                      <span className="font-bold">{o.label}.</span>
                      <MathMarkdown content={o.text || "..."} />
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
                <p className="mb-1 text-[11px] font-bold text-white">
                  Explanation preview
                </p>
                <MathMarkdown
                  content={qExplanation || "*Explanation preview will appear here...*"}
                />
              </div>
            </div>
          </div>
        ) : tab === "bulk" ? (
          <div className="rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <FileJson className="h-5 w-5 text-white" />
              <h2 className="text-base font-bold text-white">
                JSON bulk question importer (Zod-validated)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Target module (optional)
              </label>
              <Combobox aria-label="Target module" size="sm" items={[{ value: "", label: "Standalone practice bank" }, ...allModules.map((m) => ({ value: String(m.id), label: String(m.label) }))]} value={String(bulkModuleId)} onValueChange={(v) => setBulkModuleId((v ?? ""))} className="mt-1 w-full min-w-44" />
            </div>

            <textarea
              aria-label="Bulk questions JSON"
              rows={14}
              value={bulkJson}
              onChange={(e) => setBulkJson(e.target.value)}
              className="glass-field w-full p-4 font-mono text-xs"
            />

            {bulkResult && (
              <div
                className={cn(
                  "rounded-lg border p-3 text-xs",
                  bulkResult.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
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

            <Button type="button" disabled={importingBulk} onClick={handleBulkImport} variant="filled" size="lg" loading={importingBulk}>Validate &amp; Import Questions</Button>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-zinc-950 p-6 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-white">
                Question Bank ({questions.length} shown)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((st) => (
                  <Button key={st} type="button" onClick={() => setBankStatus(st)} variant={bankStatus === st ? "filled" : "glass"} size="sm">{st}</Button>
                ))}
                {questions.some((q) => q.status === "DRAFT") && (
                  <Button type="button" onClick={() =>
                      handleBulkStatusChange(
                        questions.filter((q) => q.status === "DRAFT").map((q) => q.id),
                        "PUBLISHED"
                      )
                    } size="sm">Publish visible drafts</Button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400">
                    <th className="py-2 pr-4">Section</th>
                    <th className="py-2 pr-4">Domain / skill</th>
                    <th className="py-2 pr-4">Assignment</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Prompt</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {questions.map((q) => (
                    <tr key={q.id}>
                      <td className="py-2.5 pr-4 font-bold">{q.section}</td>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-white">{q.domain}</p>
                        <p className="text-zinc-400">{q.skill}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-zinc-400">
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
                              ? "bg-amber-500/15 text-amber-300"
                              : q.status === "ARCHIVED"
                              ? "bg-white/15 text-zinc-300"
                              : "bg-emerald-500/15 text-emerald-300"
                          )}
                        >
                          {q.status ?? "PUBLISHED"}
                        </span>
                      </td>
                      <td className="max-w-xs truncate py-2.5 pr-4 text-zinc-300">
                        {q.promptText}
                      </td>
                      <td className="py-2.5 flex items-center gap-1">
                        {q.status === "DRAFT" && (
                          <Button type="button" onClick={() => handleBulkStatusChange([q.id], "PUBLISHED")} size="sm">Publish</Button>
                        )}
                        <Button type="button" onClick={() => handleDuplicateQuestion(q)} title="Duplicate question into editor" aria-label="Duplicate question" icon={<Copy />} />
                        <Button type="button" onClick={() => handleDeleteQuestion(q.id)} title="Delete question" aria-label="Delete question" icon={<Trash2 />} />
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
