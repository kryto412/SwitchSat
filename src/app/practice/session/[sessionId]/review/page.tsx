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
  Play,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { MathMarkdown } from "@/components/MathMarkdown";
import { PassageHighlighter } from "@/components/exam/PassageHighlighter";
import { ZoomableDiagram } from "@/components/exam/ZoomableDiagram";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";
import type { MCQOption, PassageHighlight } from "@/lib/constants";
import { cn, formatSecondsToMMSS, safeJsonParse } from "@/lib/utils";

interface ReviewItem {
  index: number;
  selectedAnswer: string | null;
  isCorrect: boolean;
  isFlagged: boolean;
  highlightsJson: string;
  timeSpentSeconds: number;
  question: {
    id: string;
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
  };
}

type ReviewFilter = "ALL" | "INCORRECT" | "CORRECT" | "FLAGGED" | "UNANSWERED";

export default function PracticeReviewPage() {
  const params = useParams<{ sessionId: string }>();
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState("RW");
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/practice/session/${params.sessionId}/review`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setSection(data.session?.section ?? "RW");
        setItems(data.items ?? []);
      }
      setLoading(false);
    }
    load();
  }, [params.sessionId]);

  const stats = useMemo(() => {
    const total = items.length;
    const correct = items.filter((i) => i.isCorrect).length;
    const unanswered = items.filter((i) => !i.selectedAnswer?.trim()).length;
    const incorrect = total - correct - unanswered;
    const totalTime = items.reduce((s, i) => s + (i.timeSpentSeconds ?? 0), 0);
    const avgTime = total > 0 ? Math.round(totalTime / total) : 0;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, incorrect, unanswered, totalTime, avgTime, accuracy };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      if (filter === "CORRECT") return i.isCorrect;
      if (filter === "INCORRECT") return !i.isCorrect && Boolean(i.selectedAnswer?.trim());
      if (filter === "UNANSWERED") return !i.selectedAnswer?.trim();
      if (filter === "FLAGGED") return i.isFlagged;
      return true;
    });
  }, [items, filter]);

  const activeItem =
    filteredItems.find((i) => i.index - 1 === selectedIdx) ?? filteredItems[0] ?? null;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppNavbar />
        <div className="flex h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/practice"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Practice Builder
            </Link>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.025em] text-slate-900">
              Topic Practice Review — {section === "MATH" ? "Math" : "Reading & Writing"}
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            {stats.incorrect > 0 && (
              <Link
                href="/practice?mode=mistakes"
                className="spring-pill inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50/90 px-5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Practice Mistakes Again
              </Link>
            )}
            <Link
              href="/practice"
              className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-[#F97316] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#EA580C]"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              New Practice Session
            </Link>
          </div>
        </div>

        {/* Summary Cards (12-Col Bento) */}
        <div className="grid grid-cols-12 gap-6">
          <div className="antigravity-float-1 col-span-12 rounded-[32px] border border-blue-400/40 bg-gradient-to-br from-blue-700 to-indigo-800 p-6 text-white shadow-xl sm:col-span-6 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Accuracy
            </p>
            <p className="mt-2 text-4xl font-extrabold">{stats.accuracy}%</p>
            <p className="mt-2 text-xs text-blue-100">
              {stats.correct} / {stats.total} Correct
            </p>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Incorrect
              </p>
              <p className="mt-2 text-3xl font-bold text-rose-600">{stats.incorrect}</p>
              <p className="mt-2 text-xs text-slate-500">Review explanations below</p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Unanswered
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-700">{stats.unanswered}</p>
              <p className="mt-2 text-xs text-slate-500">Left blank before submit</p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={3} className="h-full">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Time Spent
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900">
                {formatSecondsToMMSS(stats.totalTime)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Avg {stats.avgTime}s per question
              </p>
            </LiquidGlassCard>
          </div>
        </div>

        {/* Filter Pills & Quick-Jump Numbered Grid */}
        <LiquidGlassCard className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: `All (${stats.total})` },
                { id: "INCORRECT", label: `Incorrect (${stats.incorrect})` },
                { id: "CORRECT", label: `Correct (${stats.correct})` },
                { id: "UNANSWERED", label: `Unanswered (${stats.unanswered})` },
                {
                  id: "FLAGGED",
                  label: `Marked for Review (${items.filter((i) => i.isFlagged).length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  filter === f.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {filteredItems.map((it) => {
              const isSelected = activeItem?.index === it.index;
              const isBlank = !it.selectedAnswer?.trim();
              return (
                <button
                  key={it.question.id}
                  type="button"
                  onClick={() => setSelectedIdx(it.index - 1)}
                  className={cn(
                    "relative flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-xs font-bold transition-transform hover:scale-105",
                    it.isCorrect
                      ? "bg-emerald-600 text-white"
                      : isBlank
                      ? "border border-slate-300 bg-slate-100 text-slate-700"
                      : "bg-rose-600 text-white",
                    isSelected && "ring-2 ring-slate-900 ring-offset-2"
                  )}
                >
                  {it.index}
                  {it.isFlagged && (
                    <Bookmark className="absolute -right-1 -top-1 h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
        </LiquidGlassCard>

        {/* Inline Full Question Review View */}
        {activeItem ? (
          <LiquidGlassCard className="space-y-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-7 min-w-7 items-center justify-center rounded bg-slate-900 px-2 text-xs font-bold text-white">
                  {activeItem.index}
                </span>
                <div>
                  <p className="text-xs font-bold text-blue-700">
                    {activeItem.question.domain} • {activeItem.question.difficulty}
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {activeItem.question.skill}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {activeItem.timeSpentSeconds}s
                </span>
                {activeItem.isCorrect ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 font-bold text-rose-700">
                    <XCircle className="h-3.5 w-3.5" />{" "}
                    {activeItem.selectedAnswer ? "Incorrect" : "Unanswered"}
                  </span>
                )}
              </div>
            </div>

            {activeItem.question.imageUrl && (
              <ZoomableDiagram src={activeItem.question.imageUrl} />
            )}

            {activeItem.question.passageText && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <PassageHighlighter
                  passageText={activeItem.question.passageText}
                  highlights={safeJsonParse<PassageHighlight[]>(
                    activeItem.highlightsJson,
                    []
                  )}
                  highlightToolActive={false}
                  readOnly
                  serifFont={activeItem.question.section === "RW"}
                />
              </div>
            )}

            <PassageHighlighter
              passageText={activeItem.question.promptText}
              highlights={safeJsonParse<PassageHighlight[]>(
                activeItem.highlightsJson,
                []
              )}
              highlightToolActive={false}
              readOnly
              serifFont={false}
              showHint={false}
            />

            {activeItem.question.questionType === "MCQ" &&
            activeItem.question.optionsJson ? (
              <div className="space-y-2.5">
                {safeJsonParse<MCQOption[]>(activeItem.question.optionsJson, []).map(
                  (opt) => {
                    const isCorrectOpt =
                      opt.label === activeItem.question.correctAnswer;
                    const isStudentOpt = opt.label === activeItem.selectedAnswer;
                    return (
                      <div
                        key={opt.label}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-3.5 text-sm",
                          isCorrectOpt
                            ? "border-emerald-500 bg-emerald-50"
                            : isStudentOpt
                            ? "border-rose-400 bg-rose-50"
                            : "border-slate-200 bg-white"
                        )}
                      >
                        <span className="font-bold">{opt.label}.</span>
                        <div className="flex-1">
                          <MathMarkdown content={opt.text} />
                        </div>
                        {isCorrectOpt && (
                          <span className="text-xs font-bold text-emerald-700">
                            Correct Answer
                          </span>
                        )}
                        {isStudentOpt && !isCorrectOpt && (
                          <span className="text-xs font-bold text-rose-700">
                            Your Answer
                          </span>
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <span>
                  Your Answer:{" "}
                  <strong className="font-mono">
                    {activeItem.selectedAnswer || "Unanswered"}
                  </strong>
                </span>
                <span>
                  Correct Answer:{" "}
                  <strong className="font-mono text-emerald-700">
                    {activeItem.question.correctAnswer}
                  </strong>
                </span>
              </div>
            )}

            <div className="rounded-[20px] border border-blue-200/70 bg-blue-50/80 p-5 text-sm text-slate-800">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-blue-800">
                Step-by-Step Explanation
              </p>
              <MathMarkdown content={activeItem.question.explanation} />
            </div>
          </LiquidGlassCard>
        ) : (
          <LiquidGlassCard className="p-10 text-center text-sm text-slate-500">
            No questions match the selected filter.
          </LiquidGlassCard>
        )}
      </main>
    </div>
  );
}
