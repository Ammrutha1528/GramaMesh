import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { ok } from "@/lib/api/responses";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-metrics");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const villageId = auth.profile.village_id;

  let reqQuery = auth.supabase
    .from("service_requests")
    .select("id, status, category_id, created_at")
    .eq("village_id", villageId);

  if (from) reqQuery = reqQuery.gte("created_at", from);
  if (to) reqQuery = reqQuery.lte("created_at", to);

  const [
    { count: residents },
    { count: workers },
    { data: workerProfiles },
    { data: requests },
    { data: categories },
  ] = await Promise.all([
    auth.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("village_id", villageId)
      .eq("role", "resident"),
    auth.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("village_id", villageId)
      .eq("role", "worker"),
    auth.supabase
      .from("worker_profiles")
      .select("user_id, approval, profiles!inner(village_id)")
      .eq("profiles.village_id", villageId),
    reqQuery,
    auth.supabase
      .from("service_categories")
      .select("id, title")
      .eq("village_id", villageId),
  ]);

  const reqRows = requests ?? [];
  const openStatuses = new Set(["PENDING_REVIEW", "OPEN", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION"]);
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

  return ok({
    counts: {
      residents: residents ?? 0,
      workers: workers ?? 0,
      openRequests,
      resolvedRequests,
      pendingWorkers,
      escalatedOrDisputed,
    },
    sampleSize: reqRows.length,
    trends,
    categories: categoryStats,
  });
}
