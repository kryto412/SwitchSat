"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Play, X } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { MathMarkdown } from "@/components/MathMarkdown";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";

interface MistakeItem {
  answerId: string;
  mode: string;
  selectedAnswer: string | null;
  timeSpentSeconds: number;
  examTitle: string;
  question: {
    id: string;
    section: string;
    domain: string;
    skill: string;
    difficulty: string;
    passageText: string | null;
    promptText: string;
    correctAnswer: string;
    explanation: string;
  };
}

export default function MistakesPage() {
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MistakeItem | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/mistakes", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMistakes(data.mistakes ?? []);
      }
      setLoading(false);
    }
    load();
  }, []);

  const groupedByDomain = useMemo(() => {
    const groups = new Map<string, MistakeItem[]>();
    for (const m of mistakes) {
      const list = groups.get(m.question.domain) ?? [];
      list.push(m);
      groups.set(m.question.domain, list);
    }
    return Array.from(groups.entries());
  }, [mistakes]);

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-slate-900">
              Mistake Bank
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Every missed question across Mock Exams and Practice Drills, grouped by DSAT domain.
            </p>
          </div>

          {mistakes.length > 0 && (
            <Link
              href="/practice?mode=mistakes"
              className="spring-pill inline-flex items-center gap-2 rounded-full bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-800"
            >
              <Play className="h-4 w-4" />
              Practice My Mistakes ({mistakes.length})
            </Link>
          )}
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
          </div>
        ) : mistakes.length === 0 ? (
          <LiquidGlassCard className="p-12 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-base font-semibold text-slate-800">
              No mistakes recorded yet!
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Take a mock exam or practice drill to start tracking missed questions.
            </p>
          </LiquidGlassCard>
        ) : (
          <div className="grid grid-cols-12 gap-6">
            {groupedByDomain.map(([domain, items]) => (
              <div key={domain} className="col-span-12 lg:col-span-6">
                <LiquidGlassCard tilt className="h-full">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-4">
                    <h2 className="text-base font-bold text-slate-900">{domain}</h2>
                    <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-700">
                      {items.length} missed
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {items.map((item) => (
                      <div
                        key={item.answerId}
                        onClick={() => setSelected(item)}
                        className="flex cursor-pointer flex-col justify-between gap-2 rounded-[16px] border border-white/60 bg-white/70 p-3.5 transition-colors hover:bg-white sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="rounded-full bg-slate-900/10 px-2 py-0.5 font-bold text-slate-700">
                              {item.question.section}
                            </span>
                            <span className="font-semibold text-slate-800">
                              {item.question.skill}
                            </span>
                            <span className="text-slate-400">• {item.examTitle}</span>
                          </div>
                          <div className="line-clamp-1 text-sm text-slate-700">
                            <MathMarkdown content={item.question.promptText} />
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 text-xs">
                          <span className="text-rose-600">
                            Yours: <strong>{item.selectedAnswer || "—"}</strong>
                          </span>
                          <span className="text-emerald-700">
                            Correct:{" "}
                            <strong>{item.question.correctAnswer.split("|")[0]}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </LiquidGlassCard>
              </div>
            ))}
          </div>
        )}
      </main>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="liquid-glass max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[32px] bg-white/90 p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200/70 pb-4">
              <div>
                <p className="text-xs font-bold text-blue-700">
                  {selected.question.section} • {selected.question.domain}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {selected.question.skill}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="spring-pill rounded-full p-2 text-slate-500 hover:bg-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {selected.question.passageText && (
                <div className="rounded-[16px] border border-slate-200/80 bg-white/80 p-4 font-serif text-sm">
                  <MathMarkdown content={selected.question.passageText} />
                </div>
              )}

              <div className="text-sm font-medium text-slate-900">
                <MathMarkdown content={selected.question.promptText} />
              </div>

              <div className="rounded-[16px] border border-blue-200/70 bg-blue-50/80 p-4 text-sm">
                <p className="mb-1 text-xs font-bold uppercase text-blue-800">
                  Explanation (Correct: {selected.question.correctAnswer})
                </p>
                <MathMarkdown content={selected.question.explanation} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
