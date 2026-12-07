"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import type { RequestStatus, ServiceRequest } from "@/types/domain";

export default function ResidentRequestsPage() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const url = statusFilter
        ? `/api/requests?status=${encodeURIComponent(statusFilter)}`
        : "/api/requests";
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setRequests(json.data?.items ?? []);
      }
      setLoading(false);
    }
    load();
  }, [statusFilter]);

  const filtered = requests.filter((r) =>
    r.summary.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">My Requests</h1>
        <Link
          href="/resident/request/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#064E3B] px-4 text-sm font-medium text-white hover:bg-[#053D2E]"
        >
          New Request
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search requests"
            placeholder="Search by summary..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="OPEN">Searching Nearby</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
          <option value="COMPLETED">Completed</option>
          <option value="ESCALATED">Escalated</option>
          <option value="DISPUTED">Disputed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No matching requests"
          description="Try clearing your search filter or submit a new service request."
        />
      ) : (
        <div className="grid gap-3">
          {filtered.map((req) => (
            <Link key={req.id} href={`/resident/requests/${req.id}`}>
              <Card className="hover:border-[#10B981] transition-colors">
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">{req.summary}</p>
                    <p className="text-xs text-slate-500">
                      Ref: {req.id.slice(0, 8)} • {new Date(req.created_at).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={req.status as RequestStatus} />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
