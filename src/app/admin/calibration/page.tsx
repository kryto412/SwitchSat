"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";

interface CalibrationItem {
  id: string;
  section: string;
  domain: string;
  skill: string;
  difficulty: string;
  questionType: string;
  promptText: string;
  status: string;
  attempts: number;
  correctCount: number;
  accuracyPct: number;
  avgTimeSec: number;
  calibrationFlag: "TOO_HARD_FOR_EASY" | "TOO_EASY_FOR_HARD" | null;
}

interface ErrorStats {
  count: number;
  meanError: number | null;
  meanAbsError: number | null;
}

interface RealVsEstimateReport {
  rows: {
    userName: string;
    testDate: string;
    real: number;
    estimate: number;
    error: number;
  }[];
  summary: ErrorStats & { byBand: Record<string, ErrorStats> };
}

function fmt(n: number | null): string {
  if (n === null) return "–";
  return `${n > 0 ? "+" : ""}${n}`;
}

function RealVsEstimate() {
  const [report, setReport] = useState<RealVsEstimateReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/admin/calibration?view=real-vs-estimate")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("failed"))))
      .then((d) => setReport({ rows: d.rows ?? [], summary: d.summary }))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
      </div>
    );
  }
  if (failed || !report) {
    return (
      <p className="py-10 text-center text-sm text-slate-500">
        Could not load the report.
      </p>
    );
  }
  if (report.rows.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-slate-500">
        No real scores with a matching estimate yet.
      </p>
    );
  }

  const { summary } = report;
  const bands: [string, ErrorStats][] = [
    ["Overall", summary],
    ...Object.entries(summary.byBand),
  ];

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Real score band</th>
              <th className="py-2 pr-3 text-right">Count</th>
              <th className="py-2 pr-3 text-right">Mean error</th>
              <th className="py-2 text-right">Mean abs error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {bands.map(([label, s]) => (
              <tr key={label}>
                <td className="py-2 pr-3 font-semibold">{label}</td>
                <td className="py-2 pr-3 text-right">{s.count}</td>
                <td className="py-2 pr-3 text-right">{fmt(s.meanError)}</td>
                <td className="py-2 text-right">
                  {s.meanAbsError === null ? "–" : s.meanAbsError}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 pr-3">Test date</th>
              <th className="py-2 pr-3 text-right">Real</th>
              <th className="py-2 pr-3 text-right">Estimate</th>
              <th className="py-2 text-right">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {report.rows.map((r, i) => (
              <tr key={`${r.userName}-${r.testDate}-${i}`}>
                <td className="py-2 pr-3 font-semibold">{r.userName}</td>
                <td className="py-2 pr-3">{r.testDate.slice(0, 10)}</td>
                <td className="py-2 pr-3 text-right">{r.real}</td>
                <td className="py-2 pr-3 text-right">{r.estimate}</td>
                <td className="py-2 text-right font-bold">{fmt(r.error)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminCalibrationPage() {
  const [view, setView] = useState<"questions" | "real">("questions");
  const [items, setItems] = useState<CalibrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState("ALL");
  const [sortBy, setSortBy] = useState<"hardest" | "easiest" | "most_answered">("hardest");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/calibration?section=${section}&sortBy=${sortBy}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .finally(() => setLoading(false));
  }, [section, sortBy]);

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-blue-950">
            Item Calibration &amp; Difficulty Audit
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Empirical accuracy and time-on-question statistics across student responses.
          </p>
        </div>

        <AdminNav />

        <div className="flex gap-2">
          {(
            [
              ["questions", "Question calibration"],
              ["real", "Real vs. estimate"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-full px-4 py-2 text-xs font-semibold ${
                view === key
                  ? "bg-blue-900 text-white"
                  : "border border-slate-300 bg-white/85 text-slate-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {view === "real" ? (
          <div className="liquid-glass rounded-[28px] p-6">
            <RealVsEstimate />
          </div>
        ) : (
        <div className="liquid-glass rounded-[28px] p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="rounded-full border border-slate-300 bg-white/85 px-4 py-2 text-xs font-semibold"
            >
              <option value="ALL">All Sections</option>
              <option value="RW">Reading &amp; Writing</option>
              <option value="MATH">Math</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "hardest" | "easiest" | "most_answered")
              }
              className="rounded-full border border-slate-300 bg-white/85 px-4 py-2 text-xs font-semibold"
            >
              <option value="hardest">Hardest First (Lowest %)</option>
              <option value="easiest">Easiest First (Highest %)</option>
              <option value="most_answered">Most Attempted</option>
            </select>
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No student response data recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 pr-3">Skill</th>
                    <th className="py-2 pr-3">Tagged Diff</th>
                    <th className="py-2 pr-3 text-right">Attempts</th>
                    <th className="py-2 pr-3 text-right">Accuracy</th>
                    <th className="py-2 pr-3 text-right">Avg Time</th>
                    <th className="py-2 pr-3">Calibration Flag</th>
                    <th className="py-2">Prompt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3 font-semibold">{item.section}</td>
                      <td className="py-3 pr-3 text-slate-700">{item.skill}</td>
                      <td className="py-3 pr-3">{item.difficulty}</td>
                      <td className="py-3 pr-3 text-right font-medium">{item.attempts}</td>
                      <td className="py-3 pr-3 text-right font-bold">
                        {item.accuracyPct}%
                      </td>
                      <td className="py-3 pr-3 text-right">{item.avgTimeSec}s</td>
                      <td className="py-3 pr-3">
                        {item.calibrationFlag ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <AlertTriangle className="h-3 w-3" />
                            {item.calibrationFlag === "TOO_HARD_FOR_EASY"
                              ? "Too Hard for Easy"
                              : "Too Easy for Hard"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Calibrated</span>
                        )}
                      </td>
                      <td className="py-3 max-w-xs truncate text-slate-600">
                        {item.promptText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}
      </main>
    </div>
  );
}
