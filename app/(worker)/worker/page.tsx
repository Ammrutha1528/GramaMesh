import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  WorkerDashboardClient,
  type WorkerOfferPreview,
} from "@/components/worker/WorkerDashboardClient";
import type { ServiceRequest, WorkerApprovalStatus } from "@/types/domain";

function isGpsFresh(accuracyM: number, capturedAt: string): boolean {
  return accuracyM <= 500 && Date.now() - Date.parse(capturedAt) <= 15 * 60 * 1000;
}

async function WorkerDashboardInner() {
  const ctx = await requireRole(["worker"]);
  const supabase = await createServerSupabaseClient();

  const [
    { data: wp },
    { data: loc },
    { data: offers },
    { data: activeJobs },
    { count: completedCount },
    { data: reviews },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("worker_profiles")
          .select("approval, availability")
          .eq("user_id", ctx.userId)
          .single(),
        supabase
          .from("worker_locations")
          .select("captured_at, accuracy_m")
          .eq("worker_id", ctx.userId)
          .maybeSingle(),
        supabase
          .from("request_offers")
          .select(
            "id, request_id, distance_km, expires_at, service_requests(summary, priority, service_categories(title))"
          )
          .eq("worker_id", ctx.userId)
          .eq("status", "pending")
          .gt("expires_at", new Date().toISOString())
          .order("distance_km", { ascending: true })
          .order("expires_at", { ascending: true }),
        supabase
          .from("service_requests")
          .select("*")
          .eq("assignee_id", ctx.userId)
          .in("status", ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION", "DISPUTED"])
          .limit(1),
        supabase
          .from("service_requests")
          .select("id", { count: "exact", head: true })
          .eq("assignee_id", ctx.userId)
          .eq("status", "COMPLETED"),
        supabase
          .from("reviews")
          .select("rating")
          .eq("worker_id", ctx.userId),
      ])
    : [{ data: null }, { data: null }, { data: [] }, { data: [] }, { count: 0 }, { data: [] }];

  const formattedOffers: WorkerOfferPreview[] = (offers ?? []).map((o) => {
    const sr = o.service_requests as unknown as {
      summary?: string;
      priority?: string;
      service_categories?: { title?: string } | null;
    } | null;
    return {
      id: o.id,
      request_id: o.request_id,
      distance_km: o.distance_km,
      expires_at: o.expires_at,
      summary: sr?.summary ?? "Service Request",
      priority: sr?.priority ?? "normal",
      categoryTitle: sr?.service_categories?.title ?? "Service",
    };
  });

  const ratings = (reviews ?? []).map((r) => r.rating);
  const averageRating =
    ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;

  const hasFreshLocation = Boolean(
    loc && isGpsFresh(loc.accuracy_m, loc.captured_at)
  );

  return (
    <WorkerDashboardClient
      initial={{
        userId: ctx.userId,
        displayName: ctx.profile.display_name,
        approval: (wp?.approval ?? "pending") as WorkerApprovalStatus,
        availability: wp?.availability ?? false,
        hasFreshLocation,
        lastAccuracyM: loc?.accuracy_m ?? null,
        lastCapturedAt: loc?.captured_at ?? null,
        completedCount: completedCount ?? 0,
        averageRating,
        activeJob: (activeJobs?.[0] ?? null) as ServiceRequest | null,
        offers: formattedOffers,
      }}
    />
  );
}

export default function WorkerDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <WorkerDashboardInner />
    </Suspense>
  );
}
