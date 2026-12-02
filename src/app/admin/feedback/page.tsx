"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { SegmentedControl, Select } from "glisse";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";
import { categoryLabel, FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback";
import { cn } from "@/lib/utils";

interface FeedbackEntry {
  id: string;
  kind: "PROBLEM" | "IDEA";
  category: string;
  message: string;
  pagePath: string | null;
  contactEmail: string | null;
  status: FeedbackStatus;
  createdAt: string;
  user: { name: string | null; email: string } | null;
}

const STATUS_LABEL: Record<FeedbackStatus, string> = {
  NEW: "New",
  REVIEWED: "Reviewed",
  DONE: "Done",
};

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string>("NEW");
  const [kind, setKind] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [newCount, setNewCount] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ page: String(page), limit: "30" });
    if (status !== "ALL") qs.set("status", status);
    if (kind !== "ALL") qs.set("kind", kind);
    fetch(`/api/admin/feedback?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items ?? []);
        setNewCount(d.newCount ?? 0);
        setTotalPages(d.pagination?.totalPages ?? 1);
      })
      .finally(() => setLoading(false));
  }, [page, status, kind]);

  useEffect(load, [load]);

  async function setItemStatus(id: string, next: FeedbackStatus) {
    const prevStatus = items.find((i) => i.id === id)?.status;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: next } : i)));
    const res = await fetch(`/api/admin/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      load();
      return;
    }
    if (prevStatus === "NEW" && next !== "NEW") setNewCount((n) => Math.max(0, n - 1));
    if (prevStatus !== "NEW" && next === "NEW") setNewCount((n) => n + 1);
    // Drop it from a filtered view it no longer belongs to.
    if (status !== "ALL" && next !== status) {
      setItems((prev) => prev.filter((i) => i.id !== id));
    }
  }

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-white">Feedback</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Problem reports and ideas sent from the Report button.{" "}
            <span className="tabular-nums text-zinc-300">{newCount} new</span>
          </p>
        </div>

        <AdminNav />

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            aria-label="Status"
            items={[
              ...FEEDBACK_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
              { value: "ALL", label: "All" },
            ]}
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          />
          <Select
            aria-label="Type"
            items={[
              { value: "ALL", label: "Problems and ideas" },
              { value: "PROBLEM", label: "Problems" },
              { value: "IDEA", label: "Ideas" },
            ]}
            value={kind}
            onValueChange={(v) => {
              setKind(v);
              setPage(1);
            }}
          />
        </div>

        <div className="liquid-glass rounded-2xl">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-400">Nothing here yet.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {items.map((f) => (
                <li
                  key={f.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5",
                          f.kind === "PROBLEM"
                            ? "bg-red-500/15 text-red-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        )}
                      >
                        {f.kind === "PROBLEM" ? "Problem" : "Idea"}
                      </span>
                      <span className="text-zinc-300">{categoryLabel(f.kind, f.category)}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="tabular-nums text-zinc-500">
                        {dateFmt.format(new Date(f.createdAt))}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-100">
                      {f.message}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {f.user ? f.user.name ?? f.user.email : f.contactEmail ?? "Signed-out visitor"}
                      {f.pagePath && (
                        <>
                          {" · on "}
                          <code className="text-zinc-400">{f.pagePath}</code>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0">
                  <SegmentedControl
                    aria-label="Set status"
                    size="sm"
                    items={FEEDBACK_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
                    value={f.status}
                    onValueChange={(v) => setItemStatus(f.id, v as FeedbackStatus)}
                  />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-3 text-sm text-zinc-400">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-full border border-white/10 px-3 py-1 transition-colors hover:bg-white/5 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="tabular-nums">
              {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-white/10 px-3 py-1 transition-colors hover:bg-white/5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
