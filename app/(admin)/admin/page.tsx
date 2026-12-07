import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminCharts } from "@/components/admin/AdminCharts";

async function AdminDashboardInner() {
  const ctx = await requireRole(["admin"]);
  const supabase = await createServerSupabaseClient();
  const villageId = ctx.profile.village_id;

  const [
    { count: residents },
    { count: workers },
    { data: workerProfiles },
    { data: requests },
    { data: categories },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("village_id", villageId)
          .eq("role", "resident"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("village_id", villageId)
          .eq("role", "worker"),
        supabase
          .from("worker_profiles")
          .select("user_id, approval, profiles!inner(village_id)")
          .eq("profiles.village_id", villageId),
        supabase
          .from("service_requests")
          .select("id, status, category_id, created_at")
          .eq("village_id", villageId),
        supabase
          .from("service_categories")
          .select("id, title")
          .eq("village_id", villageId),
      ])
    : [{ count: 0 }, { count: 0 }, { data: [] }, { data: [] }, { data: [] }];

  const reqRows = requests ?? [];
  const openStatuses = new Set([
    "PENDING_REVIEW",
    "OPEN",
    "ASSIGNED",
    "EN_ROUTE",
    "IN_PROGRESS",
    "AWAITING_CONFIRMATION",
  ]);
  let openRequests = 0;
  let resolvedRequests = 0;
  let escalatedOrDisputed = 0;

  const trendMap = new Map<string, number>();
  const catCountMap = new Map<string, number>();

  for (const r of reqRows) {
    if (openStatuses.has(r.status)) openRequests += 1;
    if (r.status === "COMPLETED") resolvedRequests += 1;
    if (r.status === "ESCALATED" || r.status === "DISPUTED") escalatedOrDisputed += 1;

    const day = r.created_at.slice(0, 10);
    trendMap.set(day, (trendMap.get(day) ?? 0) + 1);
    catCountMap.set(r.category_id, (catCountMap.get(r.category_id) ?? 0) + 1);
  }

  const pendingWorkers = (workerProfiles ?? []).filter((w) => w.approval === "pending").length;
  const catTitleById = new Map((categories ?? []).map((c) => [c.id, c.title]));

  const trends = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, count }));

  const categoryStats = Array.from(catCountMap.entries()).map(([catId, count]) => ({
    name: catTitleById.get(catId) ?? "Other",
    count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Village Operations Overview
          </h1>
          <p className="text-sm text-slate-600">
            Live metrics from persisted village records ({reqRows.length} total requests).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/workers?approval=pending"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Verify Workers
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Manage Villages
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Users className="h-4 w-4 text-slate-700" /> Residents
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{residents ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Workers
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{workers ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-500" /> Open / Active
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{openRequests}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Resolved
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{resolvedRequests}</p>
          </CardContent>
        </Card>
      </div>

      {/* Operational Queues */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className={pendingWorkers > 0 ? "border-amber-300" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Pending Worker Verification</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-sm text-slate-600">
              {pendingWorkers} worker(s) awaiting approval &amp; skill assignment.
            </span>
            <Link
              href="/admin/workers?approval=pending"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Review
            </Link>
          </CardContent>
        </Card>

        <Card className={escalatedOrDisputed > 0 ? "border-amber-300" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Escalated &amp; Disputed Queue
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-sm text-slate-600">
              {escalatedOrDisputed} request(s) needing manual assignment or resolution.
            </span>
            <Link
              href="/admin/requests"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Triage
            </Link>
          </CardContent>
        </Card>
      </div>

      <AdminCharts trends={trends} categories={categoryStats} />
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <AdminDashboardInner />
    </Suspense>
  );
}
