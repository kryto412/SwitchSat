"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Ban,
  Bookmark,
  Calculator,
  Clock,
  FileText,
  Highlighter,
  Loader2,
  LogOut,
  ScanLine,
  Undo2,
} from "lucide-react";
import { DesmosModal } from "@/components/exam/DesmosModal";
import { LineReaderOverlay } from "@/components/exam/LineReaderOverlay";
import { MathReferenceModal } from "@/components/exam/MathReferenceModal";
import { PassageHighlighter } from "@/components/exam/PassageHighlighter";
import { SprInput } from "@/components/exam/SprInput";
import { ZoomableDiagram } from "@/components/exam/ZoomableDiagram";
import {
  ExamFooterNavigator,
  type NavigatorItemStatus,
} from "@/components/exam/ExamFooterNavigator";
import { CheckYourWorkScreen } from "@/components/exam/CheckYourWorkScreen";
import type { MCQOption, PassageHighlight } from "@/lib/constants";
import { cn, formatSecondsToMMSS, safeJsonParse } from "@/lib/utils";

interface SessionQuestion {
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
}

interface AnswerState {
  selectedAnswer: string | null;
  eliminatedOptions: string[];
  highlights: PassageHighlight[];
  isFlagged: boolean;
  timeSpentSeconds: number;
}

interface DrillSessionData {
  id: string;
  section: string;
  isTimed: boolean;
  timeLimitSeconds: number | null;
  currentIndex: number;
  status: string;
}

function BluebookDashedDivider() {
  return (
    <div
      aria-hidden="true"
      className="h-[3px] w-full shrink-0"
      style={{
        backgroundImage:
          "repeating-linear-gradient(to right, #1d4ed8 0 14px, transparent 14px 18px, #64748b 18px 32px, transparent 32px 36px, #0f172a 36px 50px, transparent 50px 54px)",
      }}
    />
  );
}

export default function PracticeSessionPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<DrillSessionData | null>(null);
  const [userName, setUserName] = useState("Student");
  const [questions, setQuestions] = useState<SessionQuestion[]>([]);
  const [answersMap, setAnswersMap] = useState<Record<string, AnswerState>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isReviewPage, setIsReviewPage] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [totalElapsed, setTotalElapsed] = useState(0);

  // Tools
  const [highlightMode, setHighlightMode] = useState(true);
  const [eliminatorMode, setEliminatorMode] = useState(false);
  const [lineReaderOpen, setLineReaderOpen] = useState(false);
  const [desmosOpen, setDesmosOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/practice/session/${params.sessionId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        router.push("/practice");
        return;
      }
      const data = await res.json();
      if (data.session.status === "COMPLETED") {
        router.push(`/practice/session/${params.sessionId}/review`);
        return;
      }

      setSession(data.session);
      setUserName(data.userName ?? "Student");
      setQuestions(data.questions ?? []);
      setCurrentIdx(data.session.currentIndex ?? 0);
      if (data.session.isTimed && data.session.timeLimitSeconds) {
        setSecondsLeft(data.session.timeLimitSeconds);
      }

      const map: Record<string, AnswerState> = {};
      for (const q of data.questions ?? []) {
        map[q.id] = {
          selectedAnswer: null,
          eliminatedOptions: [],
          highlights: [],
          isFlagged: false,
          timeSpentSeconds: 0,
        };
      }
      for (const saved of data.savedAnswers ?? []) {
        map[saved.questionId] = {
          selectedAnswer: saved.selectedAnswer ?? null,
          eliminatedOptions: safeJsonParse<string[]>(saved.eliminatedOptionsJson, []),
          highlights: safeJsonParse<PassageHighlight[]>(saved.highlightsJson, []),
          isFlagged: Boolean(saved.isFlagged),
          timeSpentSeconds: saved.timeSpentSeconds ?? 0,
        };
      }
      setAnswersMap(map);
      setLoading(false);
    }
    load();
  }, [params.sessionId, router]);

  const persistAnswer = useCallback(
    async (questionId: string, state: AnswerState) => {
      await fetch(`/api/practice/session/${params.sessionId}/answer`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          selectedAnswer: state.selectedAnswer,
          eliminatedOptionsJson: JSON.stringify(state.eliminatedOptions),
          highlightsJson: JSON.stringify(state.highlights),
          isFlagged: state.isFlagged,
          timeSpentSeconds: state.timeSpentSeconds,
        }),
      });
    },
    [params.sessionId]
  );

  const scheduleSave = useCallback(
    (questionId: string, nextState: AnswerState) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        persistAnswer(questionId, nextState);
      }, 200);
    },
    [persistAnswer]
  );

  const handleFinishAndGrade = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);

    const currentQ = questions[currentIdx];
    if (currentQ && answersMap[currentQ.id]) {
      await persistAnswer(currentQ.id, answersMap[currentQ.id]);
    }

    const res = await fetch(`/api/practice/session/${params.sessionId}/submit`, {
      method: "POST",
    });
    setSubmitting(false);

    if (res.ok) {
      router.push(`/practice/session/${params.sessionId}/review`);
    }
  }, [submitting, questions, currentIdx, answersMap, persistAnswer, params.sessionId, router]);

  // Timer + per-question time tracking
  useEffect(() => {
    if (loading || !session) return;
    const t = setInterval(() => {
      setTotalElapsed((s) => s + 1);
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(t);
          handleFinishAndGrade();
          return 0;
        }
        return prev - 1;
      });

      if (!isReviewPage && questions[currentIdx]) {
        const qId = questions[currentIdx].id;
        setAnswersMap((prev) => {
          const cur = prev[qId];
          if (!cur) return prev;
          return {
            ...prev,
            [qId]: { ...cur, timeSpentSeconds: cur.timeSpentSeconds + 1 },
          };
        });
      }
    }, 1000);
    return () => clearInterval(t);
  }, [loading, session, isReviewPage, currentIdx, questions, handleFinishAndGrade]);

  const currentQ = questions[currentIdx];
  const currentAnswer: AnswerState = useMemo(() => {
    if (!currentQ) {
      return {
        selectedAnswer: null,
        eliminatedOptions: [],
        highlights: [],
        isFlagged: false,
        timeSpentSeconds: 0,
      };
    }
    return (
      answersMap[currentQ.id] ?? {
        selectedAnswer: null,
        eliminatedOptions: [],
        highlights: [],
        isFlagged: false,
        timeSpentSeconds: 0,
      }
    );
  }, [answersMap, currentQ]);

  const updateCurrentAnswer = (patch: Partial<AnswerState>) => {
    if (!currentQ) return;
    const next: AnswerState = { ...currentAnswer, ...patch };
    setAnswersMap((prev) => ({ ...prev, [currentQ.id]: next }));
    scheduleSave(currentQ.id, next);
  };

  const toggleEliminateOption = (label: string) => {
    const exists = currentAnswer.eliminatedOptions.includes(label);
    const nextElim = exists
      ? currentAnswer.eliminatedOptions.filter((l) => l !== label)
      : [...currentAnswer.eliminatedOptions, label];
    const nextSelected =
      !exists && currentAnswer.selectedAnswer === label
        ? null
        : currentAnswer.selectedAnswer;
    updateCurrentAnswer({
      eliminatedOptions: nextElim,
      selectedAnswer: nextSelected,
    });
  };

  const navigatorItems: NavigatorItemStatus[] = useMemo(
    () =>
      questions.map((q) => {
        const st = answersMap[q.id];
        return {
          id: q.id,
          isAnswered: Boolean(st?.selectedAnswer?.trim()),
          isFlagged: Boolean(st?.isFlagged),
        };
      }),
    [questions, answersMap]
  );

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
      </div>
    );
  }

  const isMath = session.section === "MATH";
  const parsedOptions = currentQ?.optionsJson
    ? safeJsonParse<MCQOption[]>(currentQ.optionsJson, [])
    : [];
  const showSplitPane =
    !isMath || Boolean(currentQ?.passageText) || Boolean(currentQ?.imageUrl);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-slate-900">
      {/* TOP BLUEBOOK HEADER */}
      <header className="relative z-30 flex h-16 shrink-0 items-center justify-between bg-slate-50 px-4 sm:px-6">
        <div>
          <h1 className="text-sm font-bold text-slate-900 sm:text-base">
            Topic Practice:{" "}
            {session.section === "MATH" ? "Math" : "Reading & Writing"}
          </h1>
          <p className="text-xs text-slate-500">
            {currentQ?.domain} • {currentQ?.skill}
          </p>
        </div>

        {/* Center Timer */}
        <div
          className={cn(
            "flex items-center gap-1.5 font-mono text-base font-bold sm:text-lg",
            secondsLeft !== null && secondsLeft < 180
              ? "text-red-600"
              : "text-slate-900"
          )}
        >
          <Clock className="h-4 w-4" />
          <span>
            {secondsLeft !== null
              ? formatSecondsToMMSS(secondsLeft)
              : formatSecondsToMMSS(totalElapsed)}
          </span>
        </div>

        {/* Right Tools */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLineReaderOpen((v) => !v)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
              lineReaderOpen
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            )}
          >
            <ScanLine className="h-4 w-4" />
            <span className="hidden lg:inline">Line Reader</span>
          </button>

          <button
            type="button"
            onClick={() => setHighlightMode((v) => !v)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              highlightMode
                ? "border-amber-400 bg-amber-100 text-amber-900"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            )}
          >
            <Highlighter className="h-4 w-4" />
            <span className="hidden sm:inline">Highlights &amp; Notes</span>
          </button>

          {isMath && (
            <>
              <button
                type="button"
                onClick={() => setDesmosOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  desmosOpen
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                )}
              >
                <Calculator className="h-4 w-4" />
                <span className="hidden sm:inline">Calculator</span>
              </button>
              <button
                type="button"
                onClick={() => setReferenceOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  referenceOpen
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                )}
              >
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Reference</span>
              </button>
            </>
          )}

          <Link
            href="/practice"
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </Link>
        </div>
      </header>

      <BluebookDashedDivider />

      {/* MAIN WORKSPACE */}
      {isReviewPage ? (
        <CheckYourWorkScreen
          subtitle="Review your answered, unanswered, and flagged questions before grading this training drill."
          items={navigatorItems}
          submitting={submitting}
          submitLabel="Finish & Grade Practice"
          onSelectQuestion={(idx) => {
            setCurrentIdx(idx);
            setIsReviewPage(false);
          }}
          onReturnToQuestions={() => setIsReviewPage(false)}
          onSubmit={handleFinishAndGrade}
        />
      ) : (
        <main className="flex flex-1 overflow-hidden">
          {showSplitPane && currentQ && (
            <div className="w-1/2 overflow-y-auto border-r border-slate-200 bg-white p-6 sm:p-8">
              {currentQ.imageUrl && <ZoomableDiagram src={currentQ.imageUrl} />}
              {currentQ.passageText && (
                <PassageHighlighter
                  passageText={currentQ.passageText}
                  highlights={currentAnswer.highlights}
                  highlightToolActive={highlightMode}
                  onAddHighlight={(h) =>
                    updateCurrentAnswer({
                      highlights: [...currentAnswer.highlights, h],
                    })
                  }
                  onUpdateHighlight={(updated) =>
                    updateCurrentAnswer({
                      highlights: currentAnswer.highlights.map((x) =>
                        x.id === updated.id ? updated : x
                      ),
                    })
                  }
                  onRemoveHighlight={(id) =>
                    updateCurrentAnswer({
                      highlights: currentAnswer.highlights.filter((x) => x.id !== id),
                    })
                  }
                  serifFont={!isMath}
                />
              )}
            </div>
          )}

          <div
            className={cn(
              "overflow-y-auto bg-white p-6 sm:p-8",
              showSplitPane ? "w-1/2" : "mx-auto w-full max-w-3xl"
            )}
          >
            {currentQ && (
              <div className="space-y-6">
                {/* Question Header Strip */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 min-w-7 items-center justify-center rounded bg-slate-900 px-2 text-xs font-bold text-white">
                      {currentIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentAnswer({ isFlagged: !currentAnswer.isFlagged })
                      }
                      className={cn(
                        "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                        currentAnswer.isFlagged
                          ? "bg-rose-50 text-rose-800"
                          : "text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      <Bookmark
                        className={cn(
                          "h-4 w-4",
                          currentAnswer.isFlagged
                            ? "fill-rose-600 text-rose-600"
                            : "text-slate-500"
                        )}
                      />
                      Mark for Review
                    </button>
                  </div>

                  {currentQ.questionType === "MCQ" && (
                    <button
                      type="button"
                      onClick={() => setEliminatorMode((v) => !v)}
                      className={cn(
                        "flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition-colors",
                        eliminatorMode
                          ? "border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]"
                          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                      )}
                      title="Toggle Answer Eliminator"
                    >
                      <span className="line-through">ABC</span>
                    </button>
                  )}
                </div>

                {/* Question Prompt (also supports 5-color pastel highlighting!) */}
                <PassageHighlighter
                  passageText={currentQ.promptText}
                  highlights={currentAnswer.highlights}
                  highlightToolActive={highlightMode}
                  onAddHighlight={(h) =>
                    updateCurrentAnswer({
                      highlights: [...currentAnswer.highlights, h],
                    })
                  }
                  onUpdateHighlight={(updated) =>
                    updateCurrentAnswer({
                      highlights: currentAnswer.highlights.map((x) =>
                        x.id === updated.id ? updated : x
                      ),
                    })
                  }
                  onRemoveHighlight={(id) =>
                    updateCurrentAnswer({
                      highlights: currentAnswer.highlights.filter((x) => x.id !== id),
                    })
                  }
                  serifFont={false}
                  showHint={false}
                />

                {/* Neutral Blue Selection ONLY — Never Auto-Reveals Correctness */}
                {currentQ.questionType === "MCQ" ? (
                  <div className="space-y-3">
                    {parsedOptions.map((opt) => {
                      const isSelected = currentAnswer.selectedAnswer === opt.label;
                      const isEliminated = currentAnswer.eliminatedOptions.includes(
                        opt.label
                      );

                      return (
                        <div key={opt.label} className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isEliminated}
                            onClick={() => {
                              if (isEliminated) return;
                              updateCurrentAnswer({ selectedAnswer: opt.label });
                            }}
                            className={cn(
                              "flex flex-1 items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                              isSelected
                                ? "border-[#1D4ED8] bg-[#EFF6FF] ring-2 ring-[#1D4ED8]/20"
                                : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50",
                              isEliminated &&
                                "cursor-not-allowed border-slate-200 bg-slate-50 opacity-45"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                                isSelected
                                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                  : "border-slate-400 text-slate-700"
                              )}
                            >
                              {opt.label}
                            </span>
                            <div
                              className={cn(
                                "flex-1 text-sm text-slate-900",
                                isEliminated && "line-through"
                              )}
                            >
                              <PassageHighlighter
                                passageText={opt.text}
                                highlights={[]}
                                highlightToolActive={false}
                                serifFont={false}
                                readOnly
                                showHint={false}
                              />
                            </div>
                          </button>

                          {isEliminated ? (
                            <button
                              type="button"
                              onClick={() => toggleEliminateOption(opt.label)}
                              className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                              Undo
                            </button>
                          ) : eliminatorMode ? (
                            <button
                              type="button"
                              onClick={() => toggleEliminateOption(opt.label)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 hover:bg-slate-100"
                              title="Eliminate option"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <SprInput
                    value={currentAnswer.selectedAnswer ?? ""}
                    onChange={(val) => updateCurrentAnswer({ selectedAnswer: val })}
                  />
                )}
              </div>
            )}
          </div>
        </main>
      )}

      <BluebookDashedDivider />

      <ExamFooterNavigator
        leftLabel={userName}
        headerTitle={`Topic Practice: ${
          session.section === "MATH" ? "Math" : "Reading & Writing"
        }`}
        items={navigatorItems}
        currentIndex={currentIdx}
        isReviewPage={isReviewPage}
        onSelectQuestion={(idx) => {
          setCurrentIdx(idx);
          setIsReviewPage(false);
        }}
        onGoToReview={() => setIsReviewPage(true)}
        onBack={() => setCurrentIdx((i) => Math.max(0, i - 1))}
        onNext={() => {
          if (currentIdx === questions.length - 1) {
            setIsReviewPage(true);
          } else {
            setCurrentIdx((i) => i + 1);
          }
        }}
      />

      <LineReaderOverlay
        isOpen={lineReaderOpen}
        onClose={() => setLineReaderOpen(false)}
      />

      {isMath && (
        <>
          <DesmosModal isOpen={desmosOpen} onClose={() => setDesmosOpen(false)} />
          <MathReferenceModal
            isOpen={referenceOpen}
            onClose={() => setReferenceOpen(false)}
            practiceMode
          />
        </>
      )}
    </div>
  );
}
