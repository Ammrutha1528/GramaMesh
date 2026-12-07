import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { haversineDistanceKm } from "@/lib/dispatch/haversine";

const TRACKABLE_STATUSES = new Set([
  "ASSIGNED",
  "EN_ROUTE",
  "IN_PROGRESS",
  "AWAITING_CONFIRMATION",
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["resident", "admin"], "request-live-location");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const db = createServiceRoleClient() ?? auth.supabase;

  const { data: reqRow, error: reqErr } = await db
    .from("service_requests")
    .select("id, village_id, resident_id, assignee_id, status")
    .eq("id", id)
    .single();

  if (reqErr || !reqRow) {
    return fail(404, "NOT_FOUND", "Service request not found");
  }

  if (auth.profile.role === "resident" && reqRow.resident_id !== auth.userId) {
    return fail(403, "FORBIDDEN", "You can only track your own requests");
  }
  if (auth.profile.role === "admin" && reqRow.village_id !== auth.profile.village_id) {
    return fail(403, "FORBIDDEN", "Cross-village access denied");
  }

  if (!reqRow.assignee_id || !TRACKABLE_STATUSES.has(reqRow.status)) {
    return ok({
      active: false,
      status: reqRow.status,
      workerId: reqRow.assignee_id,
      customer: null,
      worker: null,
      distanceKm: null,
      etaMinutes: null,
    });
  }

  const [{ data: custLoc }, { data: workerLoc }] = await Promise.all([
    db
      .from("request_locations")
      .select("lat, lng, address_text")
      .eq("request_id", id)
      .maybeSingle(),
    db
      .from("worker_locations")
      .select("lat, lng, accuracy_m, captured_at")
      .eq("worker_id", reqRow.assignee_id)
      .maybeSingle(),
  ]);

  const customer =
    custLoc && custLoc.lat != null && custLoc.lng != null
      ? { lat: custLoc.lat, lng: custLoc.lng, address: custLoc.address_text }
      : custLoc
      ? { lat: null, lng: null, address: custLoc.address_text }
      : null;

  const worker = workerLoc
    ? {
        lat: workerLoc.lat,
        lng: workerLoc.lng,
        accuracyM: workerLoc.accuracy_m,
        capturedAt: workerLoc.captured_at,
      }
    : null;

  let distanceKm: number | null = null;
  let etaMinutes: number | null = null;
  if (
    customer?.lat != null &&
    customer?.lng != null &&
    worker?.lat != null &&
    worker?.lng != null
  ) {
    const dist = haversineDistanceKm(worker.lat, worker.lng, customer.lat, customer.lng);
    if (dist !== null) {
      distanceKm = Math.round(dist * 100) / 100;
      etaMinutes = Math.max(1, Math.round((dist / 22) * 60));
    }
  }

  return ok({
    active: true,
    status: reqRow.status,
    workerId: reqRow.assignee_id,
    customer,
    worker,
    distanceKm,
    etaMinutes,
  });
}
