"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { LiquidGlassCard } from "@/components/ui/LiquidGlassCard";
import { cn } from "@/lib/utils";
import { isGuestEmail, sectionScoreError } from "@/lib/estimate";

interface AnalyticsData {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    targetScore: number;
  };
  summary: {
    latestScore: number | null;
    latestRwScore: number | null;
    latestMathScore: number | null;
    highestScore: number | null;
    totalPracticed: number;
    overallAccuracy: number;
    completedExamsCount: number;
  };
  estimate: {
    score: number;
    low: number;
    high: number;
    count: number;
  } | null;
  realScores: Array<{
    testDate: string;
    totalScore: number;
    rwScore: number;
    mathScore: number;
    estimateAtTest: number | null;
  }>;
  scoreHistory: Array<{
    label: string;
    date: string;
    totalScore: number;
    rwScore: number;
    mathScore: number;
  }>;
  domainMastery: Array<{
    domain: string;
    section: string;
    correct: number;
    total: number;
    accuracy: number | null;
  }>;
  weakestSkills: Array<{
    skill: string;
    domain: string;
    section: string;
    correct: number;
    total: number;
    accuracy: number;
  }>;
}

interface ExamListItem {
  id: string;
  title: string;
  description: string;
  isDiagnostic: boolean;
  modules: Array<{
    id: string;
    section: string;
    moduleNumber: number;
    _count: { questions: number };
  }>;
  attempts: Array<{
    id: string;
    status: string;
    currentStage: string;
    totalScore: number | null;
    rwScore: number | null;
    mathScore: number | null;
  }>;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingExamId, setStartingExamId] = useState<string | null>(null);
  const [examError, setExamError] = useState<string | null>(null);
  const [realForm, setRealForm] = useState({ testDate: "", rwScore: "", mathScore: "" });
  // Each section is 200–800 in steps of 10, so the total can't pass 1600.
  const rwScoreError = sectionScoreError(realForm.rwScore);
  const mathScoreError = sectionScoreError(realForm.mathScore);
  const scoresValid =
    realForm.rwScore !== "" && realForm.mathScore !== "" && !rwScoreError && !mathScoreError;
  const [realSaving, setRealSaving] = useState(false);
  const [realError, setRealError] = useState<string | null>(null);

  async function loadAnalytics() {
    const aRes = await fetch("/api/analytics", { cache: "no-store" });
    if (aRes.ok) setAnalytics(await aRes.json());
  }

  useEffect(() => {
    async function load() {
      const [, eRes] = await Promise.all([
        loadAnalytics(),
        fetch("/api/exams", { cache: "no-store" }),
      ]);
      if (eRes.ok) {
        const eData = await eRes.json();
        setExams(eData.exams ?? []);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function submitRealScore(e: React.FormEvent) {
    e.preventDefault();
    setRealError(null);
    if (!scoresValid) {
      setRealError("Enter each section score between 200 and 800, ending in 0.");
      return;
    }
    const rwScore = Number(realForm.rwScore);
    const mathScore = Number(realForm.mathScore);
    setRealSaving(true);
    try {
      const res = await fetch("/api/real-scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testDate: realForm.testDate,
          rwScore,
          mathScore,
          totalScore: rwScore + mathScore,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRealError(data.error ?? "Unable to save your score. Please try again.");
        return;
      }
      setRealForm({ testDate: "", rwScore: "", mathScore: "" });
      await loadAnalytics();
    } catch {
      setRealError("Network error saving your score. Please try again.");
    } finally {
      setRealSaving(false);
    }
  }

  async function startOrResumeExam(examId: string, forceNew = false) {
    setStartingExamId(examId);
    setExamError(null);
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examId, forceNew }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExamError(data.error ?? "Unable to start exam. Please try again.");
        return;
      }
      if (data.attempt?.id) {
        router.push(`/exam/${data.attempt.id}`);
      }
    } catch {
      setExamError("Network error starting exam. Please try again.");
    } finally {
      setStartingExamId(null);
    }
  }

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

  const targetScore = analytics?.user?.targetScore ?? 1400;
  const highest = analytics?.summary?.highestScore ?? 0;
  const targetProgress = Math.min(100, Math.round((highest / targetScore) * 100));

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
        {/* Welcome Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
              {analytics?.user?.name?.trim() ? `Welcome back, ${analytics.user.name.trim().split(/\s+/)[0]}` : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Track your adaptive Digital SAT performance and target your weakest domains.
            </p>
          </div>
          <Link
            href="/practice"
            className="spring-pill inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black shadow-md hover:bg-zinc-200"
          >
            <Zap className="h-4 w-4" />
            Custom practice drill
          </Link>
        </div>

        {examError && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
            {examError}
          </div>
        )}

        {/* 12-Column Asymmetric Bento Grid: Summary Cards */}
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={1} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                <span>Latest total score</span>
                <TrendingUp className="h-4 w-4 text-white" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-white">
                {analytics?.summary.latestScore ?? "—"}
              </p>
              <p className="mt-2 text-xs text-zinc-400">
                {analytics?.summary.latestScore
                  ? `RW ${analytics.summary.latestRwScore} • Math ${analytics.summary.latestMathScore}`
                  : "Complete a mock exam to see score"}
              </p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                <span>Highest score</span>
                <Award className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-white">
                {analytics?.summary.highestScore ?? "—"}
              </p>
              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-medium text-zinc-400">
                  <span>Target: {targetScore}</span>
                  <span>{targetProgress}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${targetProgress}%` }}
                  />
                </div>
              </div>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                <span>Questions practiced</span>
                <BookOpen className="h-4 w-4 text-zinc-200" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-white">
                {analytics?.summary.totalPracticed ?? 0}
              </p>
              <p className="mt-2 text-xs text-zinc-400">
                Across {analytics?.summary.completedExamsCount ?? 0} completed mock exams
              </p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={3} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                <span>Overall accuracy</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-white">
                {analytics?.summary.overallAccuracy ?? 0}%
              </p>
              <p className="mt-2 text-xs text-zinc-400">
                Combined mock &amp; practice drills
              </p>
            </LiquidGlassCard>
          </div>

          {/* Score Estimate + Real SAT score (12 cols) */}
          <div className="liquid-glass col-span-12 rounded-2xl p-6">
            {isGuestEmail(analytics?.user?.email) ? (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-semibold text-white">
                  Create a free account to track your estimate
                </p>
                <Award className="h-5 w-5 text-amber-400" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">Score estimate</h2>
                  <Award className="h-5 w-5 text-amber-400" />
                </div>
                {analytics?.estimate ? (
                  <p className="mt-3 text-sm text-zinc-300">
                    <span className="font-semibold text-white">
                      Your estimate: {analytics.estimate.score}
                    </span>{" "}
                    ({analytics.estimate.low}–{analytics.estimate.high}, from last{" "}
                    {analytics.estimate.count} realistic mock
                    {analytics.estimate.count === 1 ? "" : "s"})
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-zinc-400">
                    Take a realistic adaptive mock to get your estimate
                  </p>
                )}

                <div className="mt-5 border-t border-white/10 pt-5">
                  <h3 className="text-sm font-bold text-white">
                    Took the real SAT? Add your score
                  </h3>
                  <form
                    onSubmit={submitRealScore}
                    className="mt-3 flex flex-wrap items-end gap-3"
                  >
                    <label className="text-xs font-medium text-zinc-400">
                      Test date
                      <input
                        type="date"
                        required
                        value={realForm.testDate}
                        onChange={(e) =>
                          setRealForm({ ...realForm, testDate: e.target.value })
                        }
                        className="mt-1 block rounded-xl border border-white/15 bg-zinc-950/80 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-zinc-400">
                      Reading &amp; Writing
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="200–800"
                        maxLength={3}
                        value={realForm.rwScore}
                        aria-invalid={!!rwScoreError}
                        aria-describedby="rwScore-error"
                        onChange={(e) =>
                          setRealForm({ ...realForm, rwScore: e.target.value.replace(/D/g, "").slice(0, 3) })
                        }
                        className={cn(
                          "mt-1 block w-32 rounded-xl border bg-zinc-950/80 px-3 py-2 text-sm tabular-nums",
                          rwScoreError ? "border-red-400/70" : "border-white/15"
                        )}
                      />
                      <span id="rwScore-error" className="mt-1 block h-4 text-[11px] text-red-300">
                        {rwScoreError}
                      </span>
                    </label>
                    <label className="text-xs font-medium text-zinc-400">
                      Math
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="200–800"
                        maxLength={3}
                        value={realForm.mathScore}
                        aria-invalid={!!mathScoreError}
                        aria-describedby="mathScore-error"
                        onChange={(e) =>
                          setRealForm({ ...realForm, mathScore: e.target.value.replace(/D/g, "").slice(0, 3) })
                        }
                        className={cn(
                          "mt-1 block w-32 rounded-xl border bg-zinc-950/80 px-3 py-2 text-sm tabular-nums",
                          mathScoreError ? "border-red-400/70" : "border-white/15"
                        )}
                      />
                      <span id="mathScore-error" className="mt-1 block h-4 text-[11px] text-red-300">
                        {mathScoreError}
                      </span>
                    </label>
                    <p className="pb-2 text-xs font-semibold text-zinc-300">
                      Total:{" "}
                      {scoresValid ? Number(realForm.rwScore) + Number(realForm.mathScore) : "—"}
                    </p>
                    <button
                      type="submit"
                      disabled={realSaving || !scoresValid}
                      className="spring-pill inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
                    >
                      {realSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save score
                    </button>
                  </form>
                  {realError && (
                    <p className="mt-2 text-xs font-medium text-red-300">{realError}</p>
                  )}

                  {analytics && analytics.realScores.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {analytics.realScores.map((r) => {
                        const diff =
                          r.estimateAtTest === null ? null : r.totalScore - r.estimateAtTest;
                        return (
                          <li
                            key={`${r.testDate}-${r.totalScore}`}
                            className="rounded-xl border border-white/10 bg-zinc-950/70 px-4 py-3 text-sm"
                          >
                            <span className="font-semibold text-white">
                              {r.testDate}: {r.totalScore}
                            </span>{" "}
                            <span className="text-zinc-400">
                              (RW {r.rwScore} • Math {r.mathScore})
                            </span>
                            {r.estimateAtTest !== null && diff !== null && (
                              <span className="ml-2 text-xs text-zinc-400">
                                Estimate was {r.estimateAtTest} (
                                {diff >= 0 ? `+${diff}` : `−${Math.abs(diff)}`})
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Score Progression Chart (8 cols) */}
          <div className="liquid-glass col-span-12 rounded-2xl p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Score progression
                </h2>
                <p className="text-xs text-zinc-400">
                  Total, Reading &amp; Writing, and Math scaled scores
                </p>
              </div>
              <BarChart3 className="h-5 w-5 text-zinc-500" />
            </div>

            <div className="mt-6 h-64 w-full">
              {analytics && analytics.scoreHistory.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.scoreHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis domain={[200, 1600]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="totalScore"
                      name="Total (400-1600)"
                      stroke="var(--chart-1)"
                      strokeWidth={3}
                      dot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="rwScore"
                      name="R&W (200-800)"
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="mathScore"
                      name="Math (200-800)"
                      stroke="rgb(var(--emerald-400, 52 211 153))"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-white/15 text-sm text-zinc-400">
                  Complete your first mock exam to view score progression.
                </div>
              )}
            </div>
          </div>

          {/* Top 3 Weakest Skills (4 cols) */}
          <div className="liquid-glass col-span-12 rounded-2xl p-6 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Top 3 weakest skills
              </h2>
              <Target className="h-5 w-5 text-rose-400" />
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Prioritized by lowest accuracy
            </p>

            <div className="mt-4 space-y-3">
              {analytics && analytics.weakestSkills.length > 0 ? (
                analytics.weakestSkills.map((sk) => (
                  <div
                    key={`${sk.domain}-${sk.skill}`}
                    className="rounded-xl border border-white/10 bg-zinc-950/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                          {sk.section} • {sk.domain}
                        </span>
                        <p className="mt-1.5 text-sm font-semibold text-white">
                          {sk.skill}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-rose-400">
                        {sk.accuracy}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-zinc-400">
                        {sk.correct}/{sk.total} correct
                      </span>
                      <Link
                        href={`/practice?skill=${encodeURIComponent(sk.skill)}`}
                        className="spring-pill rounded-full bg-white px-3 py-1 text-xs font-semibold text-black hover:bg-zinc-200"
                      >
                        Drill this skill
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-zinc-400">
                  Practice questions to identify your weakest skills.
                </p>
              )}
            </div>
          </div>

          {/* Domain Mastery Breakdown (12 cols) */}
          <div className="liquid-glass col-span-12 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white">
              Domain mastery breakdown
            </h2>
            <p className="text-xs text-zinc-400">
              Accuracy across all 8 official Digital SAT domains
            </p>

            {!analytics?.domainMastery?.length && (
              <p className="mt-6 text-sm text-zinc-400">
                Answer a few questions in a mock or drill to see accuracy by domain.
              </p>
            )}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {analytics?.domainMastery.map((d) => (
                <div key={d.domain} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-200">
                      <span className="mr-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                        {d.section}
                      </span>
                      {d.domain}
                    </span>
                    <span className="font-semibold text-zinc-300">
                      {d.accuracy !== null ? `${d.accuracy}% (${d.correct}/${d.total})` : "No data"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-950/70">
                    <div
                      className={cn(
                        "h-full rounded-full transition-[width] duration-500",
                        d.accuracy === null
                          ? "bg-white/15"
                          : d.accuracy >= 75
                          ? "bg-emerald-600"
                          : d.accuracy >= 50
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      )}
                      style={{ width: `${d.accuracy ?? 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Available Mock Exams */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">
            Available full-length adaptive mock exams
          </h2>

          <div className="grid grid-cols-12 gap-6">
            {exams.map((exam) => {
              const latest = exam.attempts[0];
              const isInProgress =
                latest && (latest.status === "IN_PROGRESS" || latest.status === "BREAK");
              const isCompleted = latest && latest.status === "COMPLETED";

              return (
                <div
                  key={exam.id}
                  className="liquid-glass spring-card col-span-12 flex flex-col justify-between rounded-2xl p-6 md:col-span-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-white">
                        {exam.title}
                      </h3>
                      {exam.isDiagnostic && (
                        <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                          Adaptive
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-zinc-400">
                      {exam.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                    {isInProgress ? (
                      <>
                        <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                          In Progress ({latest.currentStage})
                        </span>
                        <button
                          type="button"
                          onClick={() => router.push(`/exam/${latest.id}`)}
                          className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Resume exam
                        </button>
                      </>
                    ) : isCompleted ? (
                      <>
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                          Last Score: {latest.totalScore}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/results/${latest.id}`}
                            className="spring-pill rounded-full border border-white/15 bg-zinc-950/80 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                          >
                            View results
                          </Link>
                          <button
                            type="button"
                            disabled={startingExamId === exam.id}
                            onClick={() => startOrResumeExam(exam.id, true)}
                            className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retake
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-zinc-400">
                          Not started • 4 adaptive modules
                        </span>
                        <button
                          type="button"
                          disabled={startingExamId === exam.id}
                          onClick={() => startOrResumeExam(exam.id, false)}
                          className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                        >
                          {startingExamId === exam.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          Start exam
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
