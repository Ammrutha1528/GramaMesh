"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { RequestStatus, ServiceRequest } from "@/types/domain";

export interface AdminWorkerOption {
  user_id: string;
  display_name: string;
}

export function AdminRequestsClient({
  initialRequests,
  approvedWorkers,
}: {
  initialRequests: ServiceRequest[];
  approvedWorkers: AdminWorkerOption[];
}) {
  const [requests, setRequests] = useState<ServiceRequest[]>(initialRequests);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedWorker, setSelectedWorker] = useState<Record<string, string>>({});
  const [reasonByReq, setReasonByReq] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reloadRequests() {
    const res = await fetch("/api/requests", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setRequests(j.data?.items ?? []);
    }
  }

  async function assignWorker(reqId: string, workerId: string | null) {
    setBusyId(reqId);
    setError(null);
    setNotice(null);
    const reason = (reasonByReq[reqId] ?? "").trim() || "Admin assignment";
    const res = await fetch(`/api/admin/requests/${reqId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workerId, reason }),
    });
    setBusyId(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message ?? "Failed to assign request.");
      return;
    }
    setNotice("Assignment updated & worker notified.");
    await reloadRequests();
  }

  async function resolveDispute(reqId: string, decision: "reopen" | "complete" | "cancel") {
    setBusyId(reqId);
    setError(null);
    setNotice(null);
    const reason = (reasonByReq[reqId] ?? "").trim() || `Admin resolved: ${decision}`;
    const res = await fetch(`/api/admin/requests/${reqId}/resolve-dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reason }),
    });
    setBusyId(null);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message ?? "Failed to resolve dispute.");
      return;
    }
    setNotice(`Dispute resolved (${decision}).`);
    await reloadRequests();
  }

  const filtered = requests.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      r.summary.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Requests &amp; Civic Triage
        </h1>
        <p className="text-sm text-slate-600">
          Search, filter, assign approved workers, and resolve escalated or disputed jobs.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search requests"
            placeholder="Search by summary, description, or reference ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by request status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="OPEN">Searching Nearby</option>
          <option value="ESCALATED">Escalated</option>
          <option value="DISPUTED">Disputed</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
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
            No requests match your search or status filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const isBusy = busyId === req.id;
            return (
              <Card key={req.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{req.summary}</p>
                      <p className="text-xs text-slate-500">
                        Ref: {req.id.slice(0, 8)} • Priority: {req.priority} •{" "}
                        {new Date(req.created_at).toLocaleString()}
                      </p>
                    </div>
                    <StatusBadge status={req.status as RequestStatus} />
                  </div>

                  <p className="text-sm text-slate-600">{req.description}</p>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center pt-2">
                    <select
                      aria-label="Select worker to assign"
                      value={selectedWorker[req.id] ?? req.assignee_id ?? ""}
                      onChange={(e) =>
                        setSelectedWorker((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                      className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="">-- Release / Auto-dispatch --</option>
                      {approvedWorkers.map((w) => (
                        <option key={w.user_id} value={w.user_id}>
                          {w.display_name}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder="Audit reason..."
                      value={reasonByReq[req.id] ?? ""}
                      onChange={(e) =>
                        setReasonByReq((p) => ({ ...p, [req.id]: e.target.value }))
                      }
                    />
                    <Button
                      type="button"
                      variant="emerald"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={isBusy}
                      onClick={() => assignWorker(req.id, selectedWorker[req.id] || null)}
                    >
                      {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                      Assign / Re-dispatch
                    </Button>
                  </div>

                  {req.status === "DISPUTED" && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                      <Button size="sm" variant="outline" disabled={isBusy} onClick={() => resolveDispute(req.id, "reopen")}>
                        Reopen Dispatch
                      </Button>
                      <Button size="sm" variant="emerald" disabled={isBusy} onClick={() => resolveDispute(req.id, "complete")}>
                        Mark Completed
                      </Button>
                      <Button size="sm" variant="destructive" disabled={isBusy} onClick={() => resolveDispute(req.id, "cancel")}>
                        Cancel Request
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
