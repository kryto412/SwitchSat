"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  MapPin,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavigatorItemStatus {
  id: string;
  isAnswered: boolean;
  isFlagged: boolean;
}

interface ExamFooterNavigatorProps {
  leftLabel: string;
  headerTitle: string;
  items: NavigatorItemStatus[];
  currentIndex: number;
  isReviewPage: boolean;
  onSelectQuestion: (index: number) => void;
  onGoToReview: () => void;
  onBack: () => void;
  onNext: () => void;
}

export function ExamFooterNavigator({
  leftLabel,
  headerTitle,
  items,
  currentIndex,
  isReviewPage,
  onSelectQuestion,
  onGoToReview,
  onBack,
  onNext,
}: ExamFooterNavigatorProps) {
  const [navigatorOpen, setNavigatorOpen] = useState(false);

  return (
    <footer className="relative z-30 flex h-16 shrink-0 items-center justify-between bg-slate-50 px-4 sm:px-6">
      <div className="truncate text-xs font-semibold text-slate-700 sm:text-sm">
        {leftLabel}
      </div>

      {/* Center Question Navigator Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setNavigatorOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 sm:text-sm"
        >
          <span>
            {isReviewPage
              ? "Review Page"
              : `Question ${currentIndex + 1} of ${items.length}`}
          </span>
          {navigatorOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </button>

        {navigatorOpen && (
          <div className="absolute bottom-14 left-1/2 w-80 -translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:w-96">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <p className="truncate text-sm font-bold text-slate-900">
                {headerTitle}
              </p>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-900" /> Current
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-[#1D4ED8]" /> Answered
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded border border-dashed border-slate-400 bg-white" />{" "}
                Unanswered
              </span>
              <span className="flex items-center gap-1">
                <Bookmark className="h-3 w-3 fill-rose-600 text-rose-600" />{" "}
                For Review
              </span>
            </div>

            <div className="mt-3 grid max-h-60 grid-cols-6 gap-2 overflow-y-auto p-1">
              {items.map((item, idx) => {
                const isCurrent = !isReviewPage && idx === currentIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectQuestion(idx);
                      setNavigatorOpen(false);
                    }}
                    className={cn(
                      "relative flex h-9 items-center justify-center rounded-md text-xs font-bold transition-transform hover:scale-105",
                      item.isAnswered
                        ? "bg-[#1D4ED8] text-white"
                        : "border border-dashed border-slate-400 bg-white text-slate-700",
                      isCurrent && "ring-2 ring-slate-900 ring-offset-1"
                    )}
                  >
                    {isCurrent && <MapPin className="mr-0.5 h-3 w-3 shrink-0" />}
                    {idx + 1}
                    {item.isFlagged && (
                      <Bookmark className="absolute -right-1 -top-1 h-3.5 w-3.5 fill-rose-600 text-rose-600" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onGoToReview();
                setNavigatorOpen(false);
              }}
              className="mt-4 w-full rounded-lg border border-[#1D4ED8] py-2 text-xs font-bold text-[#1D4ED8] hover:bg-blue-50"
            >
              Go to Review Page
            </button>
          </div>
        )}
      </div>

      {/* Right Back / Next Buttons */}
      <div className="flex items-center gap-2">
        {!isReviewPage && (
          <>
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded-full border border-[#1D4ED8] px-4 py-1.5 text-xs font-bold text-[#1D4ED8] hover:bg-blue-50 disabled:opacity-40 sm:text-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8] px-5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 sm:text-sm"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </footer>
  );
}
