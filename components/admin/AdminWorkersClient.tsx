"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ServiceCategory } from "@/types/domain";

export interface AdminWorkerRow {
  user_id: string;
  approval: string;
  availability: boolean;
  display_name: string;
  phone: string | null;
  skillIds: string[];
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  suspended: "bg-slate-100 text-slate-700 border-slate-300",
};

export function AdminWorkersClient({
  initialWorkers,
  categories,
  initialApprovalFilter = "all",
}: {
  initialWorkers: AdminWorkerRow[];
  categories: ServiceCategory[];
  initialApprovalFilter?: string;
}) {
  const [workers, setWorkers] = useState<AdminWorkerRow[]>(initialWorkers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialApprovalFilter);
  const [reasonByWorker, setReasonByWorker] = useState<Record<string, string>>({});
  const [skillsByWorker, setSkillsByWorker] = useState<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {};
    for (const w of initialWorkers) map[w.user_id] = w.skillIds;
    return map;
  });

  const [busyWorkerId, setBusyWorkerId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reloadWorkers() {
    const res = await fetch("/api/admin/workers", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      const rows: AdminWorkerRow[] = json.data?.workers ?? [];
      setWorkers(rows);
      const nextSkills: Record<string, string[]> = {};
      for (const w of rows) nextSkills[w.user_id] = w.skillIds;
      setSkillsByWorker(nextSkills);
    }
  }

  function toggleSkill(workerId: string, catId: string) {
    setSkillsByWorker((prev) => {
      const curr = prev[workerId] ?? [];
      const next = curr.includes(catId) ? curr.filter((x) => x !== catId) : [...curr, catId];
      return { ...prev, [workerId]: next };
    });
  }

  async function verify(workerId: string, decision: "approved" | "rejected" | "suspended") {
    setError(null);
    setMessage(null);
    setBusyWorkerId(workerId);

    const reason = (reasonByWorker[workerId] ?? "").trim() || `Admin marked ${decision}`;
    try {
      const res = await fetch(`/api/admin/workers/${workerId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reason,
          categoryIds: skillsByWorker[workerId] ?? [],
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? `Failed to update worker to ${decision}.`);
        return;
      }

      // Update UI immediately without waiting for full reload
      setWorkers((prev) =>
        prev.map((w) =>
          w.user_id === workerId
            ? {
                ...w,
                approval: decision,
                availability: decision === "approved" ? w.availability : false,
                skillIds: skillsByWorker[workerId] ?? w.skillIds,
              }
            : w
        )
      );
      setMessage(`Worker updated to ${decision}. Email & SMS notification queued.`);
      void reloadWorkers();
    } catch {
      setError("Network error while updating worker verification.");
    } finally {
      setBusyWorkerId(null);
    }
  }

  const filtered = workers.filter((w) => {
    if (statusFilter !== "all" && w.approval !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      w.display_name.toLowerCase().includes(q) ||
      (w.phone ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Worker Verification &amp; Skills
          </h1>
          <p className="text-sm text-slate-600">
            Approve service workers, assign trades, and trigger instant email &amp; SMS alerts.
          </p>
        </div>
      </div>

      {/* Search & Status Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search workers"
            placeholder="Search by worker name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {(["all", "pending", "approved", "rejected", "suspended"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold capitalize cursor-pointer ${
                statusFilter === tab
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No workers match your search or status filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((w) => {
            const isBusy = busyWorkerId === w.user_id;
            return (
              <Card key={w.user_id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        {w.display_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {w.phone ?? "No phone"} • {w.availability ? "Online" : "Offline"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        STATUS_BADGE[w.approval] ?? STATUS_BADGE.pending
                      }`}
                    >
                      {w.approval}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-600 mb-2">Assign Approved Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => {
                        const selected = (skillsByWorker[w.user_id] ?? []).includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            disabled={isBusy}
                            onClick={() => toggleSkill(w.user_id, cat.id)}
                            className={`min-h-[34px] rounded-full border px-3 text-xs font-medium cursor-pointer transition-colors ${
                              selected
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {cat.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Input
                      placeholder="Verification / suspension reason..."
                      value={reasonByWorker[w.user_id] ?? ""}
                      onChange={(e) =>
                        setReasonByWorker((p) => ({ ...p, [w.user_id]: e.target.value }))
                      }
                    />
                    <div className="flex flex-wrap sm:flex-nowrap shrink-0 gap-2">
                      {w.approval === "approved" ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => verify(w.user_id, "approved")}
                        >
                          {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                          Update Skills
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="emerald"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          disabled={isBusy}
                          onClick={() => verify(w.user_id, "approved")}
                        >
                          {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                          {w.approval === "suspended" ? "Re-Approve" : "Approve"}
                        </Button>
                      )}
                      {w.approval !== "approved" && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy || w.approval === "rejected"}
                          onClick={() => verify(w.user_id, "rejected")}
                        >
                          {w.approval === "rejected" ? "Rejected" : "Reject"}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={isBusy || w.approval === "suspended"}
                        onClick={() => verify(w.user_id, "suspended")}
                      >
                        {w.approval === "suspended" ? "Suspended" : "Suspend"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
