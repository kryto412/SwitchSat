"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  Mail,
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
  const [verifiedToast, setVerifiedToast] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("verified") === "1") {
        setVerifiedToast(true);
      }
    }
  }, []);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  async function handleResendVerification() {
    setResendingVerification(true);
    setVerificationMsg(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: session?.user?.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerificationMsg(data.error ?? "Unable to send verification code.");
      } else {
        const emailParam = session?.user?.email
          ? `?email=${encodeURIComponent(session.user.email)}`
          : "";
        router.push(`/verify-email${emailParam}`);
      }
    } catch {
      setVerificationMsg("Network error sending verification code.");
    } finally {
      setResendingVerification(false);
    }
  }

  useEffect(() => {
    async function load() {
      const [aRes, eRes] = await Promise.all([
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/exams", { cache: "no-store" }),
      ]);
      if (aRes.ok) setAnalytics(await aRes.json());
      if (eRes.ok) {
        const eData = await eRes.json();
        setExams(eData.exams ?? []);
      }
      setLoading(false);
    }
    load();
  }, []);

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
      <div className="min-h-screen bg-slate-50">
        <AppNavbar />
        <div className="flex h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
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
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-blue-950">
              Welcome back, {analytics?.user?.name}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Track your adaptive Digital SAT performance and target your weakest domains.
            </p>
          </div>
          <Link
            href="/practice"
            className="spring-pill inline-flex items-center gap-2 rounded-full bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-800"
          >
            <Zap className="h-4 w-4" />
            Custom Practice Drill
          </Link>
        </div>

        {verifiedToast && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Email verified! Welcome to SwitchPrep SAT.
            </span>
            <button
              type="button"
              onClick={() => setVerifiedToast(false)}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {examError && (
          <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm font-medium text-red-700">
            {examError}
          </div>
        )}

        {session?.user &&
          (session.user as { emailVerified?: boolean }).emailVerified === false &&
          session.user.role !== "ADMIN" && (
            <div className="liquid-glass rounded-[24px] border border-amber-300/70 bg-amber-50/75 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-semibold text-blue-950">
                      Verify your email address to unlock full-length adaptive exams
                    </p>
                    <p className="text-xs text-slate-600">
                      Topic practice works right away, and verifying your email takes one click.
                    </p>
                    {verificationMsg && (
                      <p className="mt-1 text-xs font-medium text-emerald-700">
                        {verificationMsg}
                      </p>
                    )}
                    {devVerifyUrl && (
                      <p className="mt-1 text-xs text-blue-700 break-all">
                        Dev verify link:{" "}
                        <Link href={devVerifyUrl} className="underline font-semibold">
                          {devVerifyUrl}
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendingVerification}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-blue-950 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                >
                  {resendingVerification ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" />
                  )}
                  Resend Verification Email
                </button>
              </div>
            </div>
          )}

        {/* 12-Column Asymmetric Bento Grid: Summary Cards */}
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={1} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Latest Total Score</span>
                <TrendingUp className="h-4 w-4 text-blue-700" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-blue-950">
                {analytics?.summary.latestScore ?? "—"}
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {analytics?.summary.latestScore
                  ? `RW ${analytics.summary.latestRwScore} • Math ${analytics.summary.latestMathScore}`
                  : "Complete a mock exam to see score"}
              </p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Highest Score</span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-blue-950">
                {analytics?.summary.highestScore ?? "—"}
              </p>
              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-medium text-slate-600">
                  <span>Target: {targetScore}</span>
                  <span>{targetProgress}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className="h-full rounded-full bg-blue-700"
                    style={{ width: `${targetProgress}%` }}
                  />
                </div>
              </div>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={2} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Questions Practiced</span>
                <BookOpen className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-blue-950">
                {analytics?.summary.totalPracticed ?? 0}
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Across {analytics?.summary.completedExamsCount ?? 0} completed mock exams
              </p>
            </LiquidGlassCard>
          </div>

          <div className="col-span-12 sm:col-span-6 lg:col-span-3">
            <LiquidGlassCard tilt floatSlot={3} className="h-full">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Overall Accuracy</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-4 text-4xl font-bold tracking-tight text-blue-950">
                {analytics?.summary.overallAccuracy ?? 0}%
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Combined Mock &amp; Practice drills
              </p>
            </LiquidGlassCard>
          </div>

          {/* Score Progression Chart (8 cols) */}
          <div className="liquid-glass col-span-12 rounded-[32px] p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-blue-950">
                  Score Progression
                </h2>
                <p className="text-xs text-slate-500">
                  Total, Reading &amp; Writing, and Math scaled scores
                </p>
              </div>
              <BarChart3 className="h-5 w-5 text-slate-400" />
            </div>

            <div className="mt-6 h-64 w-full">
              {analytics && analytics.scoreHistory.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.scoreHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis domain={[200, 1600]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="totalScore"
                      name="Total (400-1600)"
                      stroke="#1d4ed8"
                      strokeWidth={3}
                      dot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="rwScore"
                      name="R&W (200-800)"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="mathScore"
                      name="Math (200-800)"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-[16px] border border-dashed border-slate-300 text-sm text-slate-500">
                  Complete your first mock exam to view score progression.
                </div>
              )}
            </div>
          </div>

          {/* Top 3 Weakest Skills (4 cols) */}
          <div className="liquid-glass col-span-12 rounded-[32px] p-6 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-blue-950">
                Top 3 Weakest Skills
              </h2>
              <Target className="h-5 w-5 text-rose-500" />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Prioritized by lowest accuracy
            </p>

            <div className="mt-4 space-y-3">
              {analytics && analytics.weakestSkills.length > 0 ? (
                analytics.weakestSkills.map((sk) => (
                  <div
                    key={`${sk.domain}-${sk.skill}`}
                    className="rounded-[20px] border border-white/60 bg-white/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-blue-950/10 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {sk.section} • {sk.domain}
                        </span>
                        <p className="mt-1.5 text-sm font-semibold text-blue-950">
                          {sk.skill}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-rose-600">
                        {sk.accuracy}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        {sk.correct}/{sk.total} correct
                      </span>
                      <Link
                        href={`/practice?skill=${encodeURIComponent(sk.skill)}`}
                        className="spring-pill rounded-full bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        Drill This Skill
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  Practice questions to identify your weakest skills.
                </p>
              )}
            </div>
          </div>

          {/* Domain Mastery Breakdown (12 cols) */}
          <div className="liquid-glass col-span-12 rounded-[32px] p-6">
            <h2 className="text-lg font-bold text-blue-950">
              Domain Mastery Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Accuracy across all 8 official Digital SAT domains
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {analytics?.domainMastery.map((d) => (
                <div key={d.domain} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      <span className="mr-2 rounded-full bg-blue-950/10 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {d.section}
                      </span>
                      {d.domain}
                    </span>
                    <span className="font-semibold text-slate-700">
                      {d.accuracy !== null ? `${d.accuracy}% (${d.correct}/${d.total})` : "No data"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/70">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        d.accuracy === null
                          ? "bg-slate-200"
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
          <h2 className="text-xl font-bold text-blue-950">
            Available Full-Length Adaptive Mock Exams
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
                  className="liquid-glass spring-card col-span-12 flex flex-col justify-between rounded-[32px] p-6 md:col-span-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-blue-950">
                        {exam.title}
                      </h3>
                      {exam.isDiagnostic && (
                        <span className="rounded-full bg-blue-600/10 px-3 py-1 text-[11px] font-bold text-blue-700">
                          Adaptive
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      {exam.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/60 pt-4">
                    {isInProgress ? (
                      <>
                        <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800">
                          In Progress ({latest.currentStage})
                        </span>
                        <button
                          type="button"
                          onClick={() => router.push(`/exam/${latest.id}`)}
                          className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Resume Exam
                        </button>
                      </>
                    ) : isCompleted ? (
                      <>
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-800">
                          Last Score: {latest.totalScore}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/results/${latest.id}`}
                            className="spring-pill rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
                          >
                            View Results
                          </Link>
                          <button
                            type="button"
                            disabled={startingExamId === exam.id}
                            onClick={() => startOrResumeExam(exam.id, true)}
                            className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retake
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-slate-600">
                          Not Started • 4 Adaptive Modules
                        </span>
                        <button
                          type="button"
                          disabled={startingExamId === exam.id}
                          onClick={() => startOrResumeExam(exam.id, false)}
                          className="spring-pill inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          {startingExamId === exam.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          Start Exam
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
