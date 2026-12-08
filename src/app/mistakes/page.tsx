"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Play, X } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { MathMarkdown } from "@/components/MathMarkdown";
import { IMAGE_LINE } from "@/lib/math-images";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";
import { Button, Glass } from "glisse";
import { GlassLink } from "@/components/ui/GlassLink";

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
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
              Mistake bank
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Every missed question across mock exams and practice drills, grouped by SAT domain.
            </p>
          </div>

          {mistakes.length > 0 && (
            <GlassLink href="/practice?mode=mistakes" variant="filled" size="lg" icon={<Play />}>Practice My Mistakes ( {mistakes.length} )</GlassLink>
          )}
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        ) : mistakes.length === 0 ? (
          <LiquidGlassCard className="p-12 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-3 text-base font-semibold text-zinc-200">
              No mistakes yet
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Take a mock exam or practice drill to start tracking missed questions.
            </p>
          </LiquidGlassCard>
        ) : (
          <div className="grid grid-cols-12 gap-6">
            {groupedByDomain.map(([domain, items]) => (
              <div key={domain} className="col-span-12 lg:col-span-6">
                <LiquidGlassCard tilt className="h-full">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <h2 className="text-base font-bold text-white">{domain}</h2>
                    <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
                      {items.length} missed
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {items.map((item) => (
                      <div
                        key={item.answerId}
                        onClick={() => setSelected(item)}
                        className="flex cursor-pointer flex-col justify-between gap-2 rounded-lg border border-white/10 bg-zinc-950/70 p-3.5 transition-colors hover:bg-white/10 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold text-zinc-300">
                              {item.question.section}
                            </span>
                            <span className="font-semibold text-zinc-200">
                              {item.question.skill}
                            </span>
                            <span className="text-zinc-500">• {item.examTitle}</span>
                          </div>
                          <div className="line-clamp-1 text-sm text-zinc-300">
                            {IMAGE_LINE.test(item.question.promptText) ? (
                              "Math question. Open it to see the full text."
                            ) : (
                              <MathMarkdown content={item.question.promptText} />
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 text-xs">
                          <span className="text-rose-400">
                            Yours: <strong>{item.selectedAnswer || "—"}</strong>
                          </span>
                          <span className="text-emerald-300">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Glass className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-zinc-950/90 p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-bold text-white">
                  {selected.question.section} • {selected.question.domain}
                </p>
                <h3 className="text-base font-bold text-white">
                  {selected.question.skill}
                </h3>
              </div>
              <Button type="button" onClick={() => setSelected(null)} aria-label="Close" icon={<X />} />
            </div>

            <div className="mt-4 space-y-4">
              {selected.question.passageText && (
                <div className="rounded-lg border border-white/10 bg-zinc-950/80 p-4 font-serif text-sm">
                  <MathMarkdown content={selected.question.passageText} />
                </div>
              )}

              <div className="text-sm font-medium text-white">
                <MathMarkdown content={selected.question.promptText} />
              </div>

              <div className="rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
                <p className="mb-1 text-xs font-bold text-white">
                  Explanation (Correct: {selected.question.correctAnswer})
                </p>
                <MathMarkdown content={selected.question.explanation} />
              </div>
            </div>
          </Glass>
        </div>
      )}
    </div>
  );
}
