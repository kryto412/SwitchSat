"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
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
import { AdminNav } from "@/components/admin/AdminNav";

interface AnalyticsOverview {
  kpis: {
    totalUsers: number;
    verifiedUsers: number;
    proUsers: number;
    bannedUsers: number;
    totalQuestions: number;
    publishedQuestions: number;
    draftQuestions: number;
    totalCompletedExams: number;
    totalPracticeDrills: number;
    averageMockScore: number | null;
  };
  dailyActivity: Array<{
    date: string;
    signups: number;
    mockAttempts: number;
    practiceDrills: number;
  }>;
  scoreDistribution: Array<{ range: string; count: number }>;
  coverageMatrix: Array<{
    section: string;
    domain: string;
    skill: string;
    EASY: number;
    MEDIUM: number;
    HARD: number;
    total: number;
    draftCount: number;
  }>;
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [sectionFilter, setSectionFilter] = useState<"ALL" | "RW" | "MATH">("ALL");

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  const filteredMatrix =
    data?.coverageMatrix.filter(
      (row) => sectionFilter === "ALL" || row.section === sectionFilter
    ) ?? [];

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-slate-900">
            Platform Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live platform growth, score distribution, and DSAT taxonomy coverage.
          </p>
        </div>

        <AdminNav />

        {loading || !data ? (
          <div className="liquid-glass flex h-64 items-center justify-center rounded-[28px]">
            <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="liquid-glass rounded-[24px] p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Users</span>
                  <Users className="h-4 w-4 text-blue-700" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.kpis.totalUsers}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.kpis.verifiedUsers} verified • {data.kpis.proUsers} Pro
                </p>
              </div>

              <div className="liquid-glass rounded-[24px] p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Questions</span>
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.kpis.publishedQuestions}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {data.kpis.draftQuestions} drafts • {data.kpis.totalQuestions} total
                </p>
              </div>

              <div className="liquid-glass rounded-[24px] p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Mock Exams</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.kpis.totalCompletedExams}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Avg score: {data.kpis.averageMockScore ?? "—"}
                </p>
              </div>

              <div className="liquid-glass rounded-[24px] p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Practice Drills</span>
                  <TrendingUp className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.kpis.totalPracticeDrills}
                </p>
                <p className="mt-1 text-xs text-slate-600">Total drills started</p>
              </div>

              <div className="liquid-glass rounded-[24px] p-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Suspended</span>
                  <ShieldAlert className="h-4 w-4 text-red-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.kpis.bannedUsers}
                </p>
                <p className="mt-1 text-xs text-slate-600">Banned accounts</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="liquid-glass rounded-[28px] p-6 lg:col-span-7">
                <h2 className="text-base font-bold text-slate-900">
                  30-Day Platform Activity
                </h2>
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.dailyActivity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="signups"
                        name="Signups"
                        stroke="#2563eb"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="mockAttempts"
                        name="Mock Exams"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="practiceDrills"
                        name="Practice Drills"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="liquid-glass rounded-[28px] p-6 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Mock Score Distribution
                  </h2>
                  <BarChart3 className="h-4 w-4 text-slate-500" />
                </div>
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.scoreDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Students" fill="#1d4ed8" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="liquid-glass rounded-[28px] p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    DSAT Taxonomy Coverage Matrix (Published Questions)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Spot thin skills or unreviewed drafts across all official SAT domains.
                  </p>
                </div>
                <div className="flex gap-2">
                  {(["ALL", "RW", "MATH"] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectionFilter(sec)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                        sectionFilter === sec
                          ? "bg-slate-950 text-white"
                          : "bg-white/80 text-slate-700 hover:bg-white"
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-3">Section</th>
                      <th className="py-2 pr-3">Domain</th>
                      <th className="py-2 pr-3">Skill</th>
                      <th className="py-2 pr-3 text-right">Easy</th>
                      <th className="py-2 pr-3 text-right">Medium</th>
                      <th className="py-2 pr-3 text-right">Hard</th>
                      <th className="py-2 pr-3 text-right">Total</th>
                      <th className="py-2 text-right">Drafts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {filteredMatrix.map((row) => (
                      <tr key={`${row.section}-${row.domain}-${row.skill}`}>
                        <td className="py-2.5 pr-3 font-semibold">{row.section}</td>
                        <td className="py-2.5 pr-3 text-slate-700">{row.domain}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{row.skill}</td>
                        <td className="py-2.5 pr-3 text-right">{row.EASY}</td>
                        <td className="py-2.5 pr-3 text-right">{row.MEDIUM}</td>
                        <td className="py-2.5 pr-3 text-right">{row.HARD}</td>
                        <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                          {row.total}
                        </td>
                        <td className="py-2.5 text-right text-amber-700 font-semibold">
                          {row.draftCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
