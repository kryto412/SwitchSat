"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";

interface AttemptRow {
  id: string;
  examTitle: string;
  userEmail: string;
  userName: string | null;
  rwScore: number | null;
  mathScore: number | null;
  totalScore: number | null;
  completedAt: string | null;
  durationSeconds: number | null;
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default function AdminAttemptsPage() {
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/attempts?page=${page}&limit=25`)
      .then((r) => r.json())
      .then((d) => {
        setAttempts(d.attempts ?? []);
        setTotalPages(d.pagination?.totalPages ?? 1);
      })
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
            Attempt Monitor
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Completed mock exam attempts with R&amp;W, Math, total scaled scores, and duration.
          </p>
        </div>

        <AdminNav />

        <div className="liquid-glass rounded-[28px] p-6">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-white" />
            </div>
          ) : attempts.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-400">
              No completed mock exam attempts yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase text-zinc-400">
                    <th className="py-2 pr-3">Completed Date</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Exam Title</th>
                    <th className="py-2 pr-3 text-right">R&amp;W</th>
                    <th className="py-2 pr-3 text-right">Math</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-3 whitespace-nowrap text-zinc-400">
                        {a.completedAt
                          ? new Date(a.completedAt).toLocaleString()
                          : "—"}
                      </td>
                      <td className="py-3 pr-3 font-medium text-white">
                        {a.userEmail}
                      </td>
                      <td className="py-3 pr-3 text-zinc-300">{a.examTitle}</td>
                      <td className="py-3 pr-3 text-right font-semibold">
                        {a.rwScore ?? "—"}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold">
                        {a.mathScore ?? "—"}
                      </td>
                      <td className="py-3 pr-3 text-right font-bold text-white">
                        {a.totalScore ?? "—"}
                      </td>
                      <td className="py-3 text-right text-zinc-400">
                        {formatDuration(a.durationSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 text-xs text-zinc-400">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-full border border-white/15 bg-zinc-950 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full border border-white/15 bg-zinc-950 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
