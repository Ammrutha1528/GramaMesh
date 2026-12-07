import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";

export async function GET() {
  const auth = await requireApiAuth(["worker"], "worker-offers");
  if ("error" in auth) return auth.error;

  const [
    { data: wp },
    { data: loc },
    { data: offers, error: offersErr },
    { data: activeJobs },
    { count: completedCount },
    { data: reviews },
  ] = await Promise.all([
    auth.supabase
      .from("worker_profiles")
      .select("approval, availability")
      .eq("user_id", auth.userId)
      .single(),
    auth.supabase
      .from("worker_locations")
      .select("captured_at, accuracy_m")
      .eq("worker_id", auth.userId)
      .maybeSingle(),
    auth.supabase
      .from("request_offers")
      .select(
        "id, request_id, distance_km, status, expires_at, service_requests(summary, priority, service_categories(title))"
      )
      .eq("worker_id", auth.userId)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("distance_km", { ascending: true })
      .order("expires_at", { ascending: true }),
    auth.supabase
      .from("service_requests")
      .select("*")
      .eq("assignee_id", auth.userId)
      .in("status", ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION", "DISPUTED"])
      .limit(1),
    auth.supabase
      .from("service_requests")
      .select("id", { count: "exact", head: true })
      .eq("assignee_id", auth.userId)
      .eq("status", "COMPLETED"),
    auth.supabase
      .from("reviews")
      .select("rating")
      .eq("worker_id", auth.userId),
  ]);

  if (offersErr) {
    return fail(500, "QUERY_FAILED", "Failed to load worker offers");
  }

  const formattedOffers = (offers ?? []).map((o) => {
    const sr = o.service_requests as unknown as {
      summary?: string;
      priority?: string;
      service_categories?: { title?: string } | null;
    } | null;
    return {
      id: o.id,
      request_id: o.request_id,
      distance_km: o.distance_km,
      status: o.status,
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
    loc &&
      loc.accuracy_m <= 500 &&
      Date.now() - Date.parse(loc.captured_at) <= 15 * 60 * 1000
  );

  return ok({
    offers: formattedOffers,
    summary: {
      approval: wp?.approval ?? "pending",
      availability: wp?.availability ?? false,
      hasFreshLocation,
      completedCount: completedCount ?? 0,
      averageRating,
      activeJob: activeJobs?.[0] ?? null,
      pendingOfferCount: formattedOffers.length,
    },
  });
}
