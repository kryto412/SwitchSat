"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { MathMarkdown } from "@/components/MathMarkdown";
import { PassageHighlighter } from "@/components/exam/PassageHighlighter";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";
import { cn, safeJsonParse } from "@/lib/utils";
import { customLevelLabel, scoreBadgeText } from "@/lib/mock-ui";
import type { MCQOption, PassageHighlight } from "@/lib/constants";

interface ResultAnswer {
  id: string;
  selectedAnswer: string | null;
  highlightsJson?: string;
  isFlagged: boolean;
  isCorrect: boolean | null;
  timeSpentSeconds: number;
  question: {
    id: string;
    orderInModule: number | null;
    section: string;
    domain: string;
    skill: string;
    difficulty: string;
    questionType: string;
    passageText: string | null;
    imageUrl: string | null;
    promptText: string;
    optionsJson: string | null;
    correctAnswer: string;
    explanation: string;
    module: {
      section: string;
      moduleNumber: number;
      difficultyTier: string;
    } | null;
  };
}

interface ResultAttempt {
  id: string;
  attemptType: string;
  scoreKind?: string;
  customDifficulty?: string | null;
  singleModuleSection: string | null;
  singleModuleTier: string | null;
  module2Mode: string | null;
  examMode: string;
  focusLossCount: number;
  rwModule2Tier: string | null;
  mathModule2Tier: string | null;
  rwModule1RawScore: number | null;
  rwModule1WeightedPct: number | null;
  mathModule1RawScore: number | null;
  mathModule1WeightedPct: number | null;
  rwScore: number | null;
  mathScore: number | null;
  totalScore: number | null;
  completedAt: string | null;
  exam: { title: string } | null;
  answers: ResultAnswer[];
}

export default function ResultsPage() {
  const params = useParams<{ attemptId: string }>();
  const [attempt, setAttempt] = useState<ResultAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [sectionFilter, setSectionFilter] = useState<"ALL" | "RW" | "MATH">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "CORRECT" | "INCORRECT" | "FLAGGED">("ALL");
  const [domainFilter, setDomainFilter] = useState<string>("ALL");
  const [selectedRow, setSelectedRow] = useState<ResultAnswer | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/results/${params.attemptId}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAttempt(data.attempt);
      } else if (res.status === 409) {
        const data = await res.json().catch(() => null);
        setNotice(
          data?.error ?? "Results are available after you finish the test."
        );
      }
      setLoading(false);
    }
    load();
  }, [params.attemptId]);

  const domains = useMemo(() => {
    if (!attempt) return [];
    return Array.from(new Set(attempt.answers.map((a) => a.question.domain)));
  }, [attempt]);

  const numberedAnswers = useMemo(() => {
    if (!attempt) return [];
    return attempt.answers.map((a, idx) => ({
      ...a,
      displayNumber: idx + 1,
    }));
  }, [attempt]);

  const filteredAnswers = useMemo(() => {
    return numberedAnswers.filter((a) => {
      if (sectionFilter !== "ALL" && a.question.section !== sectionFilter) return false;
      if (statusFilter === "CORRECT" && a.isCorrect !== true) return false;
      if (statusFilter === "INCORRECT" && a.isCorrect !== false) return false;
      if (statusFilter === "FLAGGED" && !a.isFlagged) return false;
      if (domainFilter !== "ALL" && a.question.domain !== domainFilter) return false;
      return true;
    });
  }, [numberedAnswers, sectionFilter, statusFilter, domainFilter]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white/5">
        <AppNavbar />
        <div className="flex h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-white" />
        </div>
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-screen bg-white/5">
        <AppNavbar />
        <div className="mx-auto max-w-4xl px-4 py-12 text-center">
          <p className="text-zinc-400">{notice ?? "Test report not found."}</p>
          <Link href="/dashboard" className="mt-4 inline-block text-sm font-semibold text-white">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isFullMockType =
    attempt.attemptType === "FULL_MOCK" || attempt.attemptType === "CUSTOM_MOCK";
  const customLabel = customLevelLabel(attempt.customDifficulty);
  const badge = scoreBadgeText(attempt.scoreKind);

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Link>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-white">
              {attempt.exam?.title ??
                (attempt.attemptType === "CUSTOM_MOCK"
                  ? `Custom Mock${customLabel ? `: ${customLabel}` : ""}`
                  : attempt.attemptType === "FULL_SECTION"
                  ? `Full Section Report: ${
                      attempt.singleModuleSection === "MATH" ? "Math" : "Reading & Writing"
                    }`
                  : `Single Module Report: ${
                      attempt.singleModuleSection === "MATH" ? "Math" : "Reading & Writing"
                    }`)}{" "}
              — Score Report
            </h1>
            {isFullMockType && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold",
                    badge.estimate
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-zinc-900/5 text-zinc-300"
                  )}
                >
                  {badge.text}
                </span>
                {customLabel && (
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white">
                    Custom: {customLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          <span
            className={cn(
              "liquid-glass inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold",
              attempt.examMode === "STRICT"
                ? attempt.focusLossCount === 0
                  ? "text-emerald-300"
                  : "text-amber-300"
                : "text-zinc-300"
            )}
          >
            {attempt.examMode === "STRICT"
              ? `Strict Mode • ${attempt.focusLossCount} Tab ${
                  attempt.focusLossCount === 1 ? "Switch" : "Switches"
                }`
              : "Flexible Practice Mode"}
          </span>
        </div>

        {/* Score Cards (12-Col Bento) */}
        {attempt.attemptType === "FULL_SECTION" ? (
          <div className="grid grid-cols-12 gap-6">
            <div className="antigravity-float-1 col-span-12 rounded-[32px] border border-white/40 bg-gradient-to-br from-zinc-100 to-zinc-600 p-6 text-black shadow-xl md:col-span-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  {attempt.singleModuleSection === "MATH" ? "Math" : "Reading & Writing"} Scaled Score
                </p>
                <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold text-white">
                  Official 200–800 Scale
                </span>
              </div>
              <p className="mt-3 text-5xl font-extrabold tracking-tight">
                {(attempt.singleModuleSection === "MATH" ? attempt.mathScore : attempt.rwScore) ?? "—"}
              </p>
              <p className="mt-3 text-xs text-zinc-300">Range: 200 – 800 • Multi-Stage Adaptive</p>
            </div>

            <div className="col-span-12 md:col-span-6">
              <LiquidGlassCard tilt floatSlot={2} className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Adaptive Difficulty Tier
                    </p>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold",
                        (attempt.singleModuleSection === "MATH"
                          ? attempt.mathModule2Tier
                          : attempt.rwModule2Tier) === "HARD"
                          ? "bg-white/15 text-white"
                          : "bg-white/10 text-zinc-300"
                      )}
                    >
                      Module 2:{" "}
                      {(attempt.singleModuleSection === "MATH"
                        ? attempt.mathModule2Tier
                        : attempt.rwModule2Tier) === "HARD"
                        ? "Upper / Hard"
                        : "Lower / Easy"}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-white">
                    {attempt.singleModuleSection === "MATH"
                      ? attempt.mathModule1RawScore !== null
                        ? `Module 1 Performance: ${attempt.mathModule1RawScore}/22 (${Math.round((attempt.mathModule1WeightedPct ?? 0) * 100)}%)`
                        : "Adaptive Evaluation Completed"
                      : attempt.rwModule1RawScore !== null
                      ? `Module 1 Performance: ${attempt.rwModule1RawScore}/27 (${Math.round((attempt.rwModule1WeightedPct ?? 0) * 100)}%)`
                      : "Adaptive Evaluation Completed"}
                  </p>
                  <p className="mt-2 text-xs text-zinc-400">
                    Questions answered across 2 timed modules. Module 2 was automatically selected based on Module 1 score.
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3 text-xs text-zinc-400">
                  <span>Total Items: {attempt.answers.length}</span>
                  <span>•</span>
                  <span>Correct: {attempt.answers.filter((a) => a.isCorrect === true).length}</span>
                  <span>•</span>
                  <span>Accuracy: {attempt.answers.length > 0 ? Math.round((attempt.answers.filter((a) => a.isCorrect === true).length / attempt.answers.length) * 100) : 0}%</span>
                </div>
              </LiquidGlassCard>
            </div>
          </div>
        ) : attempt.attemptType === "SINGLE_MODULE" ? (
          <div className="grid grid-cols-12 gap-6">
            <div className="antigravity-float-1 col-span-12 rounded-[32px] border border-white/40 bg-gradient-to-br from-zinc-100 to-zinc-600 p-6 text-black shadow-xl md:col-span-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Accuracy &amp; Raw Score
                </p>
                <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold text-white">
                  Single Module Practice
                </span>
              </div>
              <p className="mt-3 text-5xl font-extrabold tracking-tight">
                {attempt.answers.filter((a) => a.isCorrect === true).length} / {attempt.answers.length}
              </p>
              <p className="mt-3 text-xs text-zinc-300">
                {attempt.answers.length > 0
                  ? `${Math.round((attempt.answers.filter((a) => a.isCorrect === true).length / attempt.answers.length) * 100)}% accuracy across this module`
                  : "Completed"}
              </p>
            </div>

            <div className="col-span-12 md:col-span-6">
              <LiquidGlassCard tilt floatSlot={2} className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Module Details
                    </p>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold",
                        attempt.singleModuleTier === "HARD"
                          ? "bg-rose-500/15 text-rose-300"
                          : attempt.singleModuleTier === "EASY"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-white/10 text-zinc-300"
                      )}
                    >
                      {attempt.singleModuleTier === "HARD"
                        ? "Hard — 700+ Challenge"
                        : attempt.singleModuleTier === "EASY"
                        ? "Easy — Foundations"
                        : "Balanced — Standard"}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-white">
                    {attempt.singleModuleSection === "MATH" ? "Math Module" : "Reading & Writing Module"}
                  </p>
                  <p className="mt-2 text-xs text-zinc-400">
                    Targeted practice test. Review every question below with official answer explanations.
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3 text-xs text-zinc-400">
                  <span>Questions: {attempt.answers.length}</span>
                  <span>•</span>
                  <span>Mode: {attempt.examMode === "STRICT" ? "Strict Bluebook" : "Flexible"}</span>
                </div>
              </LiquidGlassCard>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-6">
            <div className="antigravity-float-1 col-span-12 rounded-[32px] border border-white/40 bg-gradient-to-br from-zinc-100 to-zinc-600 p-6 text-black shadow-xl md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Total Scaled Score
              </p>
              <p className="mt-3 text-5xl font-extrabold tracking-tight">
                {attempt.totalScore ?? "—"}
              </p>
              <p className="mt-3 text-xs text-zinc-300">Range: 400 – 1600</p>
            </div>

            <div className="col-span-12 md:col-span-4">
              <LiquidGlassCard tilt floatSlot={2} className="h-full">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Reading &amp; Writing
                  </p>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-bold",
                      attempt.rwModule2Tier === "HARD"
                        ? "bg-white/15 text-white"
                        : "bg-white/10 text-zinc-300"
                    )}
                  >
                    Module 2: {attempt.rwModule2Tier ?? "N/A"}
                  </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-white">
                  {attempt.rwScore ?? "—"}
                </p>
                <p className="mt-3 text-xs text-zinc-400">Range: 200 – 800</p>
              </LiquidGlassCard>
            </div>

            <div className="col-span-12 md:col-span-4">
              <LiquidGlassCard tilt floatSlot={3} className="h-full">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Math
                  </p>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-bold",
                      attempt.mathModule2Tier === "HARD"
                        ? "bg-white/15 text-white"
                        : "bg-white/10 text-zinc-300"
                    )}
                  >
                    Module 2: {attempt.mathModule2Tier ?? "N/A"}
                  </span>
                </div>
                <p className="mt-3 text-4xl font-bold text-white">
                  {attempt.mathScore ?? "—"}
                </p>
                <p className="mt-3 text-xs text-zinc-400">Range: 200 – 800</p>
              </LiquidGlassCard>
            </div>
          </div>
        )}

        {/* Adaptive Routing Breakdown Card */}
        {attempt.attemptType !== "SINGLE_MODULE" && (
          <LiquidGlassCard className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Adaptive Routing Path
                </h3>
                <p className="text-xs text-zinc-400">
                  Official College Board Digital SAT Multi-Stage Adaptive Analysis
                </p>
              </div>
              {attempt.module2Mode && attempt.module2Mode !== "ADAPTIVE" && (
                <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
                  {attempt.module2Mode === "FIXED_HARD" ? "Fixed Hard Mode" : "Fixed Easy Mode"}
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(isFullMockType || attempt.singleModuleSection === "RW") && (
                <div className={cn(
                  "rounded-[20px] border border-white/10 bg-zinc-950/70 p-4",
                  attempt.attemptType === "FULL_SECTION" && "sm:col-span-2"
                )}>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Reading &amp; Writing Routing
                  </p>
                  <p className="mt-2 text-sm font-semibold text-zinc-200">
                    {attempt.rwModule1RawScore !== null
                      ? `Module 1: ${attempt.rwModule1RawScore}/27 (${Math.round((attempt.rwModule1WeightedPct ?? 0) * 100)}%)`
                      : "Module 1 completed"}
                    {" → "}
                    <span
                      className={cn(
                        "font-bold",
                        attempt.rwModule2Tier === "HARD" ? "text-white" : "text-zinc-300"
                      )}
                    >
                      Routed to Module 2 ({attempt.rwModule2Tier === "HARD" ? "Upper / Hard" : "Lower / Easy • Max Score Cap: 620"})
                    </span>
                  </p>
                </div>
              )}

              {(isFullMockType || attempt.singleModuleSection === "MATH") && (
                <div className={cn(
                  "rounded-[20px] border border-white/10 bg-zinc-950/70 p-4",
                  attempt.attemptType === "FULL_SECTION" && "sm:col-span-2"
                )}>
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Math Routing
                  </p>
                  <p className="mt-2 text-sm font-semibold text-zinc-200">
                    {attempt.mathModule1RawScore !== null
                      ? `Module 1: ${attempt.mathModule1RawScore}/22 (${Math.round((attempt.mathModule1WeightedPct ?? 0) * 100)}%)`
                      : "Module 1 completed"}
                    {" → "}
                    <span
                      className={cn(
                        "font-bold",
                        attempt.mathModule2Tier === "HARD" ? "text-white" : "text-zinc-300"
                      )}
                    >
                      Routed to Module 2 ({attempt.mathModule2Tier === "HARD" ? "Upper / Hard" : "Lower / Easy • Max Score Cap: 620"})
                    </span>
                  </p>
                </div>
              )}
            </div>
          </LiquidGlassCard>
        )}

        {/* Filters & Question Review Table */}
        <LiquidGlassCard>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h2 className="text-lg font-bold text-white">
              Question-by-Question Review ({filteredAnswers.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value as "ALL" | "RW" | "MATH")}
                className="rounded-full border border-white/15 bg-zinc-950/80 px-4 py-1.5 text-xs font-semibold"
              >
                <option value="ALL">All Sections</option>
                <option value="RW">Reading &amp; Writing</option>
                <option value="MATH">Math</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "CORRECT" | "INCORRECT" | "FLAGGED")
                }
                className="rounded-full border border-white/15 bg-zinc-950/80 px-4 py-1.5 text-xs font-semibold"
              >
                <option value="ALL">All Statuses</option>
                <option value="CORRECT">Correct Only</option>
                <option value="INCORRECT">Incorrect Only</option>
                <option value="FLAGGED">Flagged Only</option>
              </select>

              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="rounded-full border border-white/15 bg-zinc-950/80 px-4 py-1.5 text-xs font-semibold"
              >
                <option value="ALL">All Domains</option>
                {domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold uppercase text-zinc-400">
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">Section / Module</th>
                  <th className="py-2.5 pr-4">Domain &amp; Skill</th>
                  <th className="py-2.5 pr-4">Your Answer</th>
                  <th className="py-2.5 pr-4">Correct</th>
                  <th className="py-2.5 pr-4">Time</th>
                  <th className="py-2.5">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredAnswers.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedRow(row)}
                    className="cursor-pointer transition-colors hover:bg-white/10"
                  >
                    <td className="py-3 pr-4 font-semibold text-zinc-300">
                      {row.displayNumber}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400">
                      {row.question.section} M{row.question.module?.moduleNumber ?? "-"} (
                      {row.question.module?.difficultyTier ?? "BASE"})
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-xs font-semibold text-white">
                        {row.question.domain}
                      </p>
                      <p className="text-xs text-zinc-400">{row.question.skill}</p>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-zinc-200">
                      {row.selectedAnswer || "—"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-emerald-300">
                      {row.question.correctAnswer.split("|")[0]}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {row.timeSpentSeconds}s
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        {row.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-400" />
                        )}
                        {row.isFlagged && (
                          <Bookmark className="h-3.5 w-3.5 fill-amber-500 text-amber-400" />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LiquidGlassCard>
      </main>

      {/* QUESTION REVIEW MODAL */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <span className="rounded bg-white/5 px-2 py-0.5 text-xs font-bold text-white">
                  {selectedRow.question.section} • {selectedRow.question.domain}
                </span>
                <h3 className="mt-1 text-base font-bold text-white">
                  {selectedRow.question.skill} ({selectedRow.question.difficulty})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {selectedRow.question.passageText && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <PassageHighlighter
                    passageText={selectedRow.question.passageText}
                    highlights={safeJsonParse<PassageHighlight[]>(
                      selectedRow.highlightsJson,
                      []
                    )}
                    highlightToolActive={false}
                    readOnly
                    serifFont={selectedRow.question.section === "RW"}
                  />
                </div>
              )}

              <PassageHighlighter
                passageText={selectedRow.question.promptText}
                highlights={safeJsonParse<PassageHighlight[]>(
                  selectedRow.highlightsJson,
                  []
                )}
                highlightToolActive={false}
                readOnly
                serifFont={false}
                showHint={false}
              />

              {selectedRow.question.questionType === "MCQ" &&
                selectedRow.question.optionsJson && (
                  <div className="space-y-2">
                    {safeJsonParse<MCQOption[]>(
                      selectedRow.question.optionsJson,
                      []
                    ).map((opt) => {
                      const isCorrectOpt =
                        opt.label === selectedRow.question.correctAnswer;
                      const isStudentOpt =
                        opt.label === selectedRow.selectedAnswer;
                      return (
                        <div
                          key={opt.label}
                          className={cn(
                            "flex items-start gap-3 rounded-lg border p-3 text-sm",
                            isCorrectOpt
                              ? "border-emerald-500 bg-emerald-500/10"
                              : isStudentOpt
                              ? "border-rose-500/50 bg-rose-500/10"
                              : "border-white/10 bg-zinc-950"
                          )}
                        >
                          <span className="font-bold">{opt.label}.</span>
                          <div className="flex-1">
                            <MathMarkdown content={opt.text} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              <div className="flex flex-wrap gap-4 rounded-lg border border-white/10 bg-white/5 p-3 text-xs">
                <span>
                  Your Answer:{" "}
                  <strong className="font-mono">
                    {selectedRow.selectedAnswer || "Unanswered"}
                  </strong>
                </span>
                <span>
                  Correct Answer:{" "}
                  <strong className="font-mono text-emerald-300">
                    {selectedRow.question.correctAnswer}
                  </strong>
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-zinc-200">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-white">
                  Step-by-Step Explanation
                </p>
                <MathMarkdown content={selectedRow.question.explanation} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
