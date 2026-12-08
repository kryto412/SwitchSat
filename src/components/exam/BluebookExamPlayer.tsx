"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Bookmark,
  Calculator,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Highlighter,
  Keyboard,
  Loader2,
  Lock,
  LogOut,
  MoreVertical,
  ScanLine,
  ShieldAlert,
  Undo2,
  X,
} from "lucide-react";
import { MathMarkdown } from "@/components/MathMarkdown";
import { CheckYourWorkScreen } from "@/components/exam/CheckYourWorkScreen";
import { DesmosModal } from "@/components/exam/DesmosModal";
import {
  ExamFooterNavigator,
  type NavigatorItemStatus,
} from "@/components/exam/ExamFooterNavigator";
import { LineReaderOverlay } from "@/components/exam/LineReaderOverlay";
import { MathReferenceModal } from "@/components/exam/MathReferenceModal";
import { PassageHighlighter } from "@/components/exam/PassageHighlighter";
import { SprInput } from "@/components/exam/SprInput";
import { ZoomableDiagram } from "@/components/exam/ZoomableDiagram";
import {
  getStageLabel,
  type AttemptStage,
  type MCQOption,
  type PassageHighlight,
} from "@/lib/constants";
import { cn, formatSecondsToMMSS, safeJsonParse } from "@/lib/utils";

interface ExamQuestion {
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
}

interface AnswerState {
  selectedAnswer: string | null;
  eliminatedOptions: string[];
  highlights: PassageHighlight[];
  isFlagged: boolean;
  timeSpentSeconds: number;
}

interface AttemptData {
  id: string;
  attemptType?: string;
  status: string;
  currentStage: AttemptStage;
  examMode: "STRICT" | "FLEXIBLE";
  focusLossCount: number;
  rwModule2Tier: string | null;
  mathModule2Tier: string | null;
  stageTimeRemainingSec: number;
  untimed?: boolean;
  exam: { id: string; title: string };
  user: { name: string; email: string };
}

function BluebookDashedDivider() {
  return (
    <div
      aria-hidden="true"
      className="h-[3px] w-full shrink-0"
      style={{
        backgroundImage:
          "repeating-linear-gradient(to right, rgb(var(--brand-violet)) 0 14px, transparent 14px 18px, rgb(var(--brand-blue)) 18px 32px, transparent 32px 36px, rgb(var(--brand-cyan)) 36px 50px, transparent 50px 54px)",
      }}
    />
  );
}

export function BluebookExamPlayer({ attemptId }: { attemptId: string }) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [moduleTransitioning, setModuleTransitioning] = useState(false);
  const [attempt, setAttempt] = useState<AttemptData | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answersMap, setAnswersMap] = useState<Record<string, AnswerState>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isReviewPage, setIsReviewPage] = useState(false);

  // Pre-Test Launch Modal & Strict Mode
  const [launchConfirmed, setLaunchConfirmed] = useState(false);
  const [selectedLaunchMode, setSelectedLaunchMode] = useState<"STRICT" | "FLEXIBLE">("STRICT");
  const [proctorBanner, setProctorBanner] = useState<string | null>(null);

  // Timer & 5-minute warning
  const [secondsLeft, setSecondsLeft] = useState(1920);
  const [timerHidden, setTimerHidden] = useState(false);
  const [fiveMinBannerDismissed, setFiveMinBannerDismissed] = useState(false);

  // Tools & Modals
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [eliminatorMode, setEliminatorMode] = useState(false);
  const [lineReaderOpen, setLineReaderOpen] = useState(false);
  const [desmosOpen, setDesmosOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);

  // Split-pane width (%)
  const [splitPercent, setSplitPercent] = useState(50);
  const isResizingSplit = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;

  const loadAttemptState = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/attempts/${attemptId}`, { cache: "no-store" });
    if (!res.ok) {
      router.push("/dashboard");
      return;
    }
    const data = await res.json();

    if (data.attempt.status === "COMPLETED") {
      router.push(`/results/${attemptId}`);
      return;
    }

    setAttempt(data.attempt);
    setQuestions(data.questions ?? []);
    setSecondsLeft(data.attempt.stageTimeRemainingSec ?? 1920);
    setCurrentIdx(0);
    setIsReviewPage(false);
    setFiveMinBannerDismissed(false);

    // If resuming mid-exam beyond RW_M1, single-module/full-section mode, or with saved answers, skip pre-test modal
    if (
      data.attempt.attemptType === "SINGLE_MODULE" ||
      data.attempt.attemptType === "FULL_SECTION" ||
      (data.attempt.currentStage !== "RW_M1" && data.attempt.currentStage !== "MATH_M1") ||
      (data.savedAnswers && data.savedAnswers.length > 0)
    ) {
      setLaunchConfirmed(true);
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
  }, [attemptId, router]);

  useEffect(() => {
    loadAttemptState();
  }, [loadAttemptState]);

  const persistAnswer = useCallback(
    async (questionId: string, state: AnswerState) => {
      await fetch(`/api/attempts/${attemptId}/answer`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          selectedAnswer: state.selectedAnswer,
          eliminatedOptionsJson: JSON.stringify(state.eliminatedOptions),
          highlightsJson: JSON.stringify(state.highlights),
          isFlagged: state.isFlagged,
          timeSpentSeconds: state.timeSpentSeconds,
          stageTimeRemainingSec: secondsLeftRef.current,
        }),
      });
    },
    [attemptId]
  );

  const scheduleSave = useCallback(
    (questionId: string, nextState: AnswerState) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        persistAnswer(questionId, nextState);
      }, 250);
    },
    [persistAnswer]
  );

  const handleModuleSubmit = useCallback(async () => {
    if (submitting || moduleTransitioning) return;
    setSubmitting(true);
    setDesmosOpen(false);
    setReferenceOpen(false);
    setLineReaderOpen(false);

    const currentQ = questions[currentIdx];
    if (currentQ && answersMap[currentQ.id]) {
      await persistAnswer(currentQ.id, answersMap[currentQ.id]);
    }

    setModuleTransitioning(true);
    const [res] = await Promise.all([
      fetch(`/api/attempts/${attemptId}/submit-module`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedStage: attempt?.currentStage }),
      }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    const data = await res.json();
    setSubmitting(false);
    setModuleTransitioning(false);

    if (data.attempt?.status === "COMPLETED") {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      router.push(`/results/${attemptId}`);
      return;
    }

    await loadAttemptState();
  }, [
    submitting,
    moduleTransitioning,
    questions,
    currentIdx,
    answersMap,
    persistAnswer,
    attemptId,
    router,
    loadAttemptState,
  ]);

  const handleResumeFromBreak = useCallback(async () => {
    setSubmitting(true);
    await fetch(`/api/attempts/${attemptId}/resume-from-break`, {
      method: "POST",
    });
    setSubmitting(false);
    await loadAttemptState();
  }, [attemptId, loadAttemptState]);

  const handleSaveAndExit = async () => {
    const currentQ = questions[currentIdx];
    if (currentQ && answersMap[currentQ.id]) {
      await persistAnswer(currentQ.id, answersMap[currentQ.id]);
    } else {
      await fetch(`/api/attempts/${attemptId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageTimeRemainingSec: secondsLeft }),
      });
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    router.push("/dashboard");
  };

  async function confirmLaunchMode() {
    await fetch(`/api/attempts/${attemptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examMode: selectedLaunchMode }),
    });
    setAttempt((prev) => (prev ? { ...prev, examMode: selectedLaunchMode } : prev));
    setLaunchConfirmed(true);

    if (selectedLaunchMode === "STRICT" && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  // Strict Mode focus-loss & fullscreen listeners + beforeunload guard
  useEffect(() => {
    if (!launchConfirmed || !attempt || attempt.status !== "IN_PROGRESS") return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    if (attempt.examMode !== "STRICT") {
      return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }

    const recordFocusLoss = (reason: string) => {
      setProctorBanner(reason);
      fetch(`/api/attempts/${attemptId}/focus`, { method: "PATCH" })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.focusLossCount === "number") {
            setAttempt((prev) =>
              prev ? { ...prev, focusLossCount: d.focusLossCount } : prev
            );
          }
        })
        .catch(() => {});
    };

    const onVisibility = () => {
      if (document.hidden) {
        recordFocusLoss("Proctor Notice: Tab switch detected and recorded.");
      }
    };
    const onBlur = () => {
      recordFocusLoss("Proctor Notice: Window focus left the exam.");
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        recordFocusLoss("Proctor Notice: Fullscreen mode was exited.");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [launchConfirmed, attempt, attemptId]);

  // Countdown tick + per-question time tracking + 5-min force-visible rule
  useEffect(() => {
    if (loading || !attempt || !launchConfirmed || moduleTransitioning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        // Untimed practice: modules never count down (the break still does).
        if (attempt.untimed && attempt.currentStage !== "BREAK") return prev;
        if (prev <= 301 && timerHidden) {
          setTimerHidden(false);
        }
        if (prev <= 1) {
          clearInterval(interval);
          if (attempt.currentStage === "BREAK") {
            handleResumeFromBreak();
          } else {
            handleModuleSubmit();
          }
          return 0;
        }
        return prev - 1;
      });

      if (attempt.currentStage !== "BREAK" && !isReviewPage && questions[currentIdx]) {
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

    return () => clearInterval(interval);
  }, [
    loading,
    attempt,
    launchConfirmed,
    moduleTransitioning,
    timerHidden,
    currentIdx,
    isReviewPage,
    questions,
    handleModuleSubmit,
    handleResumeFromBreak,
  ]);

  // Official Bluebook Keyboard Shortcuts
  useEffect(() => {
    if (!launchConfirmed || !attempt || attempt.currentStage === "BREAK") return;
    const isMathStage =
      attempt.currentStage === "MATH_M1" || attempt.currentStage === "MATH_M2";

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest(".dcg-container"))
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (!e.altKey && key === "l") {
        e.preventDefault();
        setLineReaderOpen((v) => !v);
        return;
      }

      if (!e.altKey) return;

      if (key === "b") {
        e.preventDefault();
        setIsReviewPage(false);
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === "x") {
        e.preventDefault();
        if (currentIdx === questions.length - 1) {
          setIsReviewPage(true);
        } else {
          setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
        }
      } else if (key === "c" && isMathStage) {
        e.preventDefault();
        setDesmosOpen((v) => !v);
      } else if (key === "r" && isMathStage) {
        e.preventDefault();
        setReferenceOpen((v) => !v);
      } else if (key === "t" && secondsLeftRef.current >= 300) {
        e.preventDefault();
        setTimerHidden((v) => !v);
      } else if (key === "o") {
        e.preventDefault();
        setEliminatorMode((v) => !v);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [launchConfirmed, attempt, currentIdx, questions.length]);

  // Split pane mouse drag
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizingSplit.current) return;
      const pct = (e.clientX / window.innerWidth) * 100;
      setSplitPercent(Math.max(30, Math.min(70, pct)));
    };
    const onUp = () => {
      isResizingSplit.current = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const currentQuestion = questions[currentIdx];
  const currentAnswer: AnswerState = useMemo(() => {
    if (!currentQuestion) {
      return {
        selectedAnswer: null,
        eliminatedOptions: [],
        highlights: [],
        isFlagged: false,
        timeSpentSeconds: 0,
      };
    }
    return (
      answersMap[currentQuestion.id] ?? {
        selectedAnswer: null,
        eliminatedOptions: [],
        highlights: [],
        isFlagged: false,
        timeSpentSeconds: 0,
      }
    );
  }, [answersMap, currentQuestion]);

  const updateCurrentAnswer = (patch: Partial<AnswerState>) => {
    if (!currentQuestion) return;
    const next: AnswerState = { ...currentAnswer, ...patch };
    setAnswersMap((prev) => ({ ...prev, [currentQuestion.id]: next }));
    scheduleSave(currentQuestion.id, next);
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

  if (loading || !attempt) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="flex items-center gap-3 text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-white" />
          <span className="text-sm font-medium">Loading Bluebook exam engine...</span>
        </div>
      </div>
    );
  }

  // 4-SECOND IRREVERSIBLE MODULE TRANSITION SCREEN
  if (moduleTransitioning) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 text-center text-black">
        <Loader2 className="h-10 w-10 animate-spin text-zinc-200" />
        <h1 className="mt-5 text-2xl font-bold">
          This module is over — saving your answers...
        </h1>
        <p className="mt-2 max-w-md text-sm text-zinc-600">
          Your responses for {getStageLabel(attempt.currentStage)} are locked and
          being scored. Please wait while we prepare the next stage.
        </p>
      </div>
    );
  }

  // PRE-TEST LAUNCH MODAL
  if (!launchConfirmed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white/10 p-4">
        <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-zinc-950 p-8 shadow-xl">
          <p className="text-xs font-bold text-white">
            Bluebook exam setup
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {attempt.exam.title}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Choose your testing environment before Section 1 begins. Once a
            module is submitted, you cannot return to it.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => setSelectedLaunchMode("STRICT")}
              className={cn(
                "w-full rounded-xl border p-4 text-left transition-colors",
                selectedLaunchMode === "STRICT"
                  ? "border-white bg-white/5 ring-2 ring-white/20"
                  : "border-white/10 hover:bg-white/5"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">
                  Strict exam mode (recommended)
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-black">
                  Test-day authentic
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Enters fullscreen, tracks tab switches and window focus, locks the
                10-minute break countdown, and disables external copy-paste.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedLaunchMode("FLEXIBLE")}
              className={cn(
                "w-full rounded-xl border p-4 text-left transition-colors",
                selectedLaunchMode === "FLEXIBLE"
                  ? "border-white bg-white/5 ring-2 ring-white/20"
                  : "border-white/10 hover:bg-white/5"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">
                  Flexible practice mode
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-zinc-300">
                  Windowed
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Allows windowed viewing, skipping the 10-minute break, and saving
                &amp; exiting anytime.
              </p>
            </button>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-5">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5"
            >
              Back to dashboard
            </button>
            <button
              type="button"
              onClick={confirmLaunchMode}
              className="rounded-lg bg-white px-6 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-zinc-200"
            >
              Begin Section 1
            </button>
          </div>
        </div>
      </div>
    );
  }

  // BREAK SCREEN
  if (attempt.currentStage === "BREAK") {
    const isStrict = attempt.examMode === "STRICT";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 text-black">
        <div className="w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-800/90 p-8 text-center shadow-2xl">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-zinc-300">
            Section 1 complete
          </span>
          <h1 className="mt-4 text-2xl font-bold">Take a 10-minute break</h1>
          <p className="mt-2 text-sm text-zinc-600">
            You have completed Reading and Writing. Do not open other
            applications or study materials during the break.
          </p>

          <div className="my-8 rounded-xl border border-zinc-700 bg-white py-6">
            <p className="text-xs text-zinc-500">
              Break time remaining
            </p>
            <p className="mt-1 font-mono text-5xl font-bold text-white">
              {formatSecondsToMMSS(secondsLeft)}
            </p>
          </div>

          {isStrict ? (
            <div className="space-y-2 rounded-xl border border-zinc-700 bg-black/60 p-4 text-xs text-zinc-600">
              <p className="flex items-center justify-center gap-1.5 font-semibold text-white">
                <Lock className="h-3.5 w-3.5 text-zinc-200" />
                Your test will resume automatically when the break ends
              </p>
              <p>
                Proctor reminder: Stay seated near your device and keep your
                testing window open so Section 2 (Math) starts on time.
              </p>
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleResumeFromBreak}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Resume Testing Now (Start Math Section)
            </button>
          )}
        </div>
      </div>
    );
  }

  const isRW =
    attempt.currentStage === "RW_M1" || attempt.currentStage === "RW_M2";
  const isMath = !isRW;
  const underFiveMinutes = secondsLeft < 300;
  const parsedOptions = currentQuestion?.optionsJson
    ? safeJsonParse<MCQOption[]>(currentQuestion.optionsJson, [])
    : [];
  const showSplitPane =
    isRW || Boolean(currentQuestion?.passageText) || Boolean(currentQuestion?.imageUrl);

  return (
    <div
      onCopy={(e) => {
        if (attempt.examMode === "STRICT" && !highlightMode) {
          e.preventDefault();
        }
      }}
      className={cn(
        "flex h-screen flex-col overflow-hidden bg-zinc-950 text-white",
        attempt.examMode === "STRICT" && !highlightMode && "select-none"
      )}
    >
      {/* TOP BLUEBOOK HEADER */}
      <header className="relative z-30 flex h-16 shrink-0 items-center justify-between bg-white/5 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-sm font-bold text-white sm:text-base">
              {getStageLabel(attempt.currentStage)}
            </h1>
            <button
              type="button"
              onClick={() => setDirectionsOpen((v) => !v)}
              className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
            >
              Directions
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Center Countdown Timer */}
        <div className="flex flex-col items-center">
          {attempt.untimed ? (
            <div className="text-xs font-semibold text-zinc-400">No time limit</div>
          ) : !timerHidden || underFiveMinutes ? (
            <div
              className={cn(
                "flex items-center gap-1.5 font-mono text-lg font-bold tracking-tight",
                underFiveMinutes ? "text-red-400" : "text-white"
              )}
            >
              <Clock className="h-4 w-4" />
              <span>{formatSecondsToMMSS(secondsLeft)}</span>
            </div>
          ) : (
            <div className="text-xs font-medium text-zinc-500">Timer hidden</div>
          )}
          {!underFiveMinutes && !attempt.untimed && (
            <button
              type="button"
              onClick={() => setTimerHidden((v) => !v)}
              className="mt-0.5 flex items-center gap-1 rounded border border-white/15 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium text-zinc-400 hover:bg-white/10"
            >
              {timerHidden ? (
                <>
                  <Eye className="h-3 w-3" /> Show
                </>
              ) : (
                <>
                  <EyeOff className="h-3 w-3" /> Hide
                </>
              )}
            </button>
          )}
        </div>

        {/* Right Context-Aware Tools */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLineReaderOpen((v) => !v)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
              lineReaderOpen
                ? "border-white bg-white/5 text-white"
                : "border-white/15 bg-zinc-950 text-zinc-300 hover:bg-white/10"
            )}
            title="Line reader (Ctrl/Cmd + L)"
          >
            <ScanLine className="h-4 w-4" />
            <span className="hidden lg:inline">Line reader</span>
          </button>

          {isRW && (
            <button
              type="button"
              onClick={() => setHighlightMode((v) => !v)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                highlightMode
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                  : "border-white/15 bg-zinc-950 text-zinc-300 hover:bg-white/10"
              )}
            >
              <Highlighter className="h-4 w-4" />
              <span className="hidden sm:inline">Highlights &amp; notes</span>
            </button>
          )}

          {isMath && (
            <>
              <button
                type="button"
                onClick={() => setDesmosOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                  desmosOpen
                    ? "border-white bg-white/5 text-white"
                    : "border-white/15 bg-zinc-950 text-zinc-300 hover:bg-white/10"
                )}
              >
                <Calculator className="h-4 w-4" />
                <span className="hidden sm:inline">Calculator</span>
              </button>
              <button
                type="button"
                onClick={() => setReferenceOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                  referenceOpen
                    ? "border-white bg-white/5 text-white"
                    : "border-white/15 bg-zinc-950 text-zinc-300 hover:bg-white/10"
                )}
              >
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Reference</span>
              </button>
            </>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
            >
              <MoreVertical className="h-4 w-4" />
              <span className="hidden sm:inline">More</span>
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-white/10 bg-zinc-950 p-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setShortcutsOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-300 hover:bg-white/10"
                >
                  <Keyboard className="h-4 w-4 text-zinc-400" />
                  Keyboard shortcuts
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndExit}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-300 hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4 text-zinc-400" />
                  Save &amp; exit exam
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <BluebookDashedDivider />

      {/* PROCTOR / 5-MIN ALERT BANNERS */}
      {proctorBanner && (
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs text-amber-300">
          <span className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            {proctorBanner} (Recorded focus events: {attempt.focusLossCount})
          </span>
          <button
            type="button"
            onClick={() => setProctorBanner(null)}
            className="rounded px-2 py-0.5 font-semibold hover:bg-amber-500/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {underFiveMinutes && !fiveMinBannerDismissed && (
        <div className="flex items-center justify-between border-b border-red-500/30 bg-red-500/10 px-6 py-2 text-xs text-red-300">
          <span className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            5 minutes remaining in this module. The timer is now locked visible.
          </span>
          <button
            type="button"
            onClick={() => setFiveMinBannerDismissed(true)}
            className="rounded px-2 py-0.5 font-semibold hover:bg-red-500/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* DIRECTIONS DROPDOWN */}
      {directionsOpen && (
        <div className="border-b border-white/10 bg-white/5 px-6 py-4 text-sm text-zinc-200">
          <div className="mx-auto flex max-w-4xl items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-bold text-white">
                {isRW ? "Reading and Writing Directions" : "Math Directions"}
              </p>
              <p className="text-xs leading-relaxed text-zinc-300">
                {isRW
                  ? "The questions in this section address a number of important reading and writing skills. Each question includes one or more passages, which may include a table or graph. Read each passage and question carefully, and then choose the best answer to the question based on the passage(s)."
                  : "The questions in this section address a number of important math skills. Use of a calculator is permitted for all questions. For Student-Produced Response (grid-in) questions, enter your numerical answer cleanly."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDirectionsOpen(false)}
              className="rounded-md bg-zinc-950 px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-white/10"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      {isReviewPage ? (
        <CheckYourWorkScreen
          subtitle="Review any unanswered or flagged questions below before submitting this module. Once submitted, you cannot return to this module."
          items={navigatorItems}
          submitting={submitting}
          submitLabel="Submit Module"
          onSelectQuestion={(idx) => {
            setCurrentIdx(idx);
            setIsReviewPage(false);
          }}
          onReturnToQuestions={() => setIsReviewPage(false)}
          onSubmit={handleModuleSubmit}
        />
      ) : (
        <main className="flex flex-1 overflow-hidden">
          {showSplitPane && currentQuestion && (
            <>
              <div
                style={{ width: `${splitPercent}%` }}
                className="h-full overflow-y-auto border-r border-white/10 bg-zinc-950 p-6 sm:p-8"
              >
                {currentQuestion.imageUrl && (
                  <ZoomableDiagram src={currentQuestion.imageUrl} />
                )}

                {currentQuestion.passageText && (
                  <PassageHighlighter
                    passageText={currentQuestion.passageText}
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
                    serifFont={isRW}
                  />
                )}
              </div>

              <div
                onMouseDown={() => {
                  isResizingSplit.current = true;
                }}
                className="w-1.5 cursor-col-resize bg-white/10 transition-colors hover:bg-white/20"
                title="Drag to resize panes"
              />
            </>
          )}

          <div
            style={showSplitPane ? { width: `${100 - splitPercent}%` } : undefined}
            className={cn(
              "h-full overflow-y-auto bg-zinc-950 p-6 sm:p-8",
              !showSplitPane && "mx-auto w-full max-w-3xl"
            )}
          >
            {currentQuestion && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 min-w-7 items-center justify-center rounded bg-white px-2 text-xs font-bold text-black">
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
                          ? "bg-amber-500/10 text-amber-300"
                          : "text-zinc-400 hover:bg-white/10"
                      )}
                    >
                      <Bookmark
                        className={cn(
                          "h-4 w-4",
                          currentAnswer.isFlagged
                            ? "fill-amber-500 text-amber-400"
                            : "text-zinc-400"
                        )}
                      />
                      Mark for review
                    </button>
                  </div>

                  {currentQuestion.questionType === "MCQ" && (
                    <button
                      type="button"
                      onClick={() => setEliminatorMode((v) => !v)}
                      className={cn(
                        "flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition-colors",
                        eliminatorMode
                          ? "border-white bg-white/5 text-white"
                          : "border-white/15 bg-zinc-950 text-zinc-400 hover:bg-white/10"
                      )}
                      title="Toggle answer eliminator (Ctrl/Cmd + Alt + O)"
                    >
                      <span className="line-through">ABC</span>
                    </button>
                  )}
                </div>

                <PassageHighlighter
                  passageText={currentQuestion.promptText}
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

                {currentQuestion.questionType === "MCQ" ? (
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
                              "flex flex-1 items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                              isSelected
                                ? "border-white bg-white/5 ring-2 ring-white/20"
                                : "border-white/15 bg-zinc-950 hover:border-white/25 hover:bg-white/5",
                              isEliminated &&
                                "cursor-not-allowed border-white/10 bg-white/5 opacity-45"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                                isSelected
                                  ? "border-white bg-white text-black"
                                  : "border-white/25 text-zinc-300"
                              )}
                            >
                              {opt.label}
                            </span>
                            <div
                              className={cn(
                                "flex-1 text-sm text-white",
                                isEliminated && "line-through"
                              )}
                            >
                              <MathMarkdown content={opt.text} />
                            </div>
                          </button>

                          {isEliminated ? (
                            <button
                              type="button"
                              onClick={() => toggleEliminateOption(opt.label)}
                              className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                              title="Undo elimination"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                              Undo
                            </button>
                          ) : eliminatorMode ? (
                            <button
                              type="button"
                              onClick={() => toggleEliminateOption(opt.label)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-zinc-950 text-zinc-400 hover:bg-white/10"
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
        leftLabel={attempt.user.name}
        headerTitle={getStageLabel(attempt.currentStage)}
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

      {/* LINE READER OVERLAY */}
      <LineReaderOverlay
        isOpen={lineReaderOpen}
        onClose={() => setLineReaderOpen(false)}
      />

      {/* MATH-ONLY DESMOS & REFERENCE MODALS */}
      {isMath && (
        <>
          <DesmosModal
            isOpen={desmosOpen}
            onClose={() => setDesmosOpen(false)}
            moduleKey={attempt.currentStage}
          />
          <MathReferenceModal
            isOpen={referenceOpen}
            onClose={() => setReferenceOpen(false)}
          />
        </>
      )}

      {/* KEYBOARD SHORTCUTS MODAL */}
      {shortcutsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-base font-bold text-white">
                Bluebook keyboard shortcuts
              </h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs">
              {[
                { keys: "Ctrl/Cmd + Alt + B", desc: "Previous Question" },
                { keys: "Ctrl/Cmd + Alt + X", desc: "Next Question" },
                { keys: "Ctrl/Cmd + Alt + C", desc: "Toggle Desmos Calculator (Math)" },
                { keys: "Ctrl/Cmd + Alt + R", desc: "Toggle Reference Sheet (Math)" },
                { keys: "Ctrl/Cmd + Alt + T", desc: "Hide / Show Timer (≥ 5:00)" },
                { keys: "Ctrl/Cmd + L", desc: "Toggle Line Reader" },
                { keys: "Ctrl/Cmd + Alt + O", desc: "Toggle Option Eliminator" },
              ].map((s) => (
                <div key={s.keys} className="flex items-center justify-between">
                  <span className="text-zinc-300">{s.desc}</span>
                  <kbd className="rounded border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-200">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
