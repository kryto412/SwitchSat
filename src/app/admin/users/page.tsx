"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, CheckCircle2, Crown, Loader2, RefreshCw, Search, Shield } from "lucide-react";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppNavbar } from "@/components/AppNavbar";
import { AdminNav } from "@/components/admin/AdminNav";
import { Button, Combobox, Glass, Input } from "glisse";

interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  role: string;
  subscriptionTier: string;
  proOverrideUntil: string | null;
  emailVerified: string | null;
  isBanned: boolean;
  bannedReason: string | null;
  createdAt: string;
  _count: { attempts: number; drillSessions: number; answers: number };
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "25",
        role,
        status,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await fetch(`/api/admin/users?${qs.toString()}`);
      const data = await res.json();
      setUsers(data.users ?? []);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, role, status, search]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function runAction(userId: string, body: Record<string, unknown>, label: string) {
    setBusyId(userId);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error ?? "Action failed." });
      } else {
        setBanner({ type: "ok", text: `Updated ${data.user.email}: ${label}` });
        await loadUsers();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="relative min-h-screen">
      <AmbientBackdrop />
      <AppNavbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-white">
            User management
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage Pro access overrides, email verification, daily quotas, roles, and suspensions.
          </p>
        </div>

        <AdminNav />

        {banner && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              banner.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {banner.text}
          </div>
        )}

        <Glass className="rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-500" />
              <Input type="text" value={search} placeholder="Search by name or email..." onValueChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }} size="sm" className="w-full" />
            </div>

            <Combobox size="sm" items={[{ value: "ALL", label: "All roles" }, { value: "STUDENT", label: "Students" }, { value: "ADMIN", label: "Admins" }]} value={String(role)} onValueChange={(v) => {
                setRole((v ?? ""));
                setPage(1);
              }} className="min-w-44" />

            <Combobox size="sm" items={[{ value: "ALL", label: "All statuses" }, { value: "VERIFIED", label: "Verified" }, { value: "UNVERIFIED", label: "Unverified" }, { value: "BANNED", label: "Suspended" }]} value={String(status)} onValueChange={(v) => {
                setStatus((v ?? ""));
                setPage(1);
              }} className="min-w-44" />
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-white" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-zinc-400">
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Role / tier</th>
                    <th className="py-2 pr-3">Verification</th>
                    <th className="py-2 pr-3">Activity</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {users.map((u) => {
                    const hasProOverride =
                      u.proOverrideUntil && new Date(u.proOverrideUntil) > new Date();
                    return (
                      <tr key={u.id} className={u.isBanned ? "bg-red-500/10" : ""}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-white">{u.name}</p>
                          <p className="text-xs text-zinc-400">{u.email}</p>
                          {u.isBanned && (
                            <span className="mt-1 inline-block rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-bold text-red-300">
                              SUSPENDED
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="font-semibold">{u.role}</span>
                          <p className="text-xs text-zinc-400">
                            {u.subscriptionTier}
                            {hasProOverride ? " (+Override)" : ""}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          {u.emailVerified ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-amber-300">
                              Unverified
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-xs text-zinc-400">
                          {u._count.attempts} exams • {u._count.drillSessions} drills •{" "}
                          {u._count.answers} answers
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <Button type="button" disabled={busyId === u.id} onClick={() =>
                                runAction(
                                  u.id,
                                  { action: "SET_PRO_OVERRIDE", days: hasProOverride ? 0 : 30 },
                                  hasProOverride ? "Cleared Pro override" : "Granted 30-day Pro"
                                )
                              } size="sm" icon={<Crown />}>{hasProOverride ? "Clear Pro" : "+30d Pro"}</Button>

                            {!u.emailVerified && (
                              <Button type="button" disabled={busyId === u.id} onClick={() =>
                                  runAction(u.id, { action: "VERIFY_EMAIL" }, "Email verified")
                                } size="sm" icon={<CheckCircle2 />}>Verify</Button>
                            )}

                            <Button type="button" disabled={busyId === u.id} onClick={() =>
                                runAction(u.id, { action: "RESET_QUOTA" }, "Quota reset")
                              } size="sm" icon={<RefreshCw />}>Reset quota</Button>

                            <Button type="button" disabled={busyId === u.id} onClick={() =>
                                runAction(
                                  u.id,
                                  {
                                    action: "SET_ROLE",
                                    role: u.role === "ADMIN" ? "STUDENT" : "ADMIN",
                                  },
                                  u.role === "ADMIN" ? "Set STUDENT" : "Set ADMIN"
                                )
                              } size="sm" icon={<Shield />}>{u.role === "ADMIN" ? "Demote" : "Make Admin"}</Button>

                            <Button
                              type="button"
                              size="sm"
                              loading={busyId === u.id}
                              destructive={!u.isBanned}
                              icon={<Ban />}
                              onClick={() =>
                                runAction(
                                  u.id,
                                  u.isBanned ? { action: "UNBAN" } : { action: "BAN" },
                                  u.isBanned ? "Unbanned" : "Suspended"
                                )
                              }
                            >
                              {u.isBanned ? "Unban" : "Ban"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} size="sm">Previous</Button>
              <Button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} size="sm">Next</Button>
            </div>
          </div>
        </Glass>
      </main>
    </div>
  );
}
