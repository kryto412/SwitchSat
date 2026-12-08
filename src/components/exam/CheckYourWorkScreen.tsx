"use client";

import { AlertTriangle, Bookmark, CheckCircle2, Loader2 } from "lucide-react";
import type { NavigatorItemStatus } from "@/components/exam/ExamFooterNavigator";
import { cn } from "@/lib/utils";

interface CheckYourWorkScreenProps {
  subtitle: string;
  items: NavigatorItemStatus[];
  submitting: boolean;
  submitLabel: string;
  onSelectQuestion: (index: number) => void;
  onReturnToQuestions: () => void;
  onSubmit: () => void;
}

export function CheckYourWorkScreen({
  subtitle,
  items,
  submitting,
  submitLabel,
  onSelectQuestion,
  onReturnToQuestions,
  onSubmit,
}: CheckYourWorkScreenProps) {
  const answeredCount = items.filter((i) => i.isAnswered).length;
  const unansweredCount = items.length - answeredCount;
  const flaggedCount = items.filter((i) => i.isFlagged).length;

  return (
    <main className="flex-1 overflow-y-auto bg-white/5 p-6 sm:p-10">
      <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-white">Check your work</h2>
        <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>

        {/* Status Summary Pill */}
        <div className="mt-4 inline-flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300">
          <span className="text-white">{answeredCount} Answered</span>
          <span className="text-zinc-600">·</span>
          <span className={unansweredCount > 0 ? "text-amber-300" : "text-zinc-400"}>
            {unansweredCount} Unanswered
          </span>
          <span className="text-zinc-600">·</span>
          <span className="text-rose-300">{flaggedCount} Marked for Review</span>
        </div>

        {unansweredCount > 0 && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              You still have {unansweredCount} unanswered{" "}
              {unansweredCount === 1 ? "question" : "questions"}. Click any tile
              below to return and answer before submitting.
            </span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded bg-white" /> Answered
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded border border-dashed border-white/25 bg-zinc-950" />{" "}
            Unanswered
          </span>
          <span className="flex items-center gap-1.5">
            <Bookmark className="h-4 w-4 fill-rose-600 text-rose-400" /> For review
          </span>
        </div>

        <div className="mt-6 grid grid-cols-5 gap-3 sm:grid-cols-9">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Question ${idx + 1}, ${item.isAnswered ? "answered" : "unanswered"}${item.isFlagged ? ", marked for review" : ""}`}
              onClick={() => onSelectQuestion(idx)}
              className={cn(
                "relative flex h-12 items-center justify-center rounded-lg text-sm font-bold transition-transform hover:scale-105",
                item.isAnswered
                  ? "bg-white text-black"
                  : "border border-dashed border-white/25 bg-zinc-950 text-zinc-300"
              )}
            >
              {idx + 1}
              {item.isFlagged && (
                <Bookmark className="absolute -right-1 -top-1 h-4 w-4 fill-rose-600 text-rose-400" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={onReturnToQuestions}
            className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/10"
          >
            Return to questions
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-zinc-200 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {submitLabel}
          </button>
        </div>
      </div>
    </main>
  );
}
