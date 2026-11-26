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
    <main className="flex-1 overflow-y-auto bg-slate-50 p-6 sm:p-10">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">Check Your Work</h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>

        {/* Status Summary Pill */}
        <div className="mt-4 inline-flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700">
          <span className="text-blue-700">{answeredCount} Answered</span>
          <span className="text-slate-300">·</span>
          <span className={unansweredCount > 0 ? "text-amber-700" : "text-slate-600"}>
            {unansweredCount} Unanswered
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-rose-700">{flaggedCount} Marked for Review</span>
        </div>

        {unansweredCount > 0 && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              You still have {unansweredCount} unanswered{" "}
              {unansweredCount === 1 ? "question" : "questions"}. Click any tile
              below to return and answer before submitting.
            </span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded bg-[#1D4ED8]" /> Answered
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded border border-dashed border-slate-400 bg-white" />{" "}
            Unanswered
          </span>
          <span className="flex items-center gap-1.5">
            <Bookmark className="h-4 w-4 fill-rose-600 text-rose-600" /> For Review
          </span>
        </div>

        <div className="mt-6 grid grid-cols-5 gap-3 sm:grid-cols-9">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectQuestion(idx)}
              className={cn(
                "relative flex h-12 items-center justify-center rounded-lg text-sm font-bold transition-transform hover:scale-105",
                item.isAnswered
                  ? "bg-[#1D4ED8] text-white"
                  : "border border-dashed border-slate-400 bg-white text-slate-700"
              )}
            >
              {idx + 1}
              {item.isFlagged && (
                <Bookmark className="absolute -right-1 -top-1 h-4 w-4 fill-rose-600 text-rose-600" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={onReturnToQuestions}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Return to Questions
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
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
