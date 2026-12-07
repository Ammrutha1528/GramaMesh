import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { selectEligibleWorkers, type WorkerCandidate } from "@/lib/dispatch/matcher";
import { createRequestSchema } from "@/lib/validation/schemas";
import { structuredLog } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["resident", "admin"], "requests-list");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const cursor = searchParams.get("cursor");
  const limit = 25;

  let query = auth.supabase
    .from("service_requests")
    .select("*")
    .eq("village_id", auth.profile.village_id)
    .order("created_at", { ascending: false })
    .limit(limit + 1);

  if (auth.profile.role === "resident") {
    query = query.eq("resident_id", auth.userId);
  }
  if (status) {
    query = query.eq("status", status);
  }
  if (cursor) {
    query = query.lt("created_at", cursor);
  }

  const { data, error } = await query;
  if (error) return fail(500, "QUERY_FAILED", "Could not load service requests");

  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? items[items.length - 1]?.created_at ?? null : null;

  return ok({ items, nextCursor });
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  const auth = await requireApiAuth(["resident"], "requests-create");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", issue?.message ?? "Invalid request data", String(issue?.path?.join(".") ?? ""));
  }

  const d = parsed.data;
  const { data, error } = await auth.supabase.rpc("create_service_request", {
    p_category_id: d.categoryId,
    p_summary: d.summary,
    p_description: d.description,
    p_priority: d.priority,
    p_lat: d.location.lat,
    p_lng: d.location.lng,
    p_address: d.location.address,
    p_source: d.location.source,
    p_accuracy_m: d.location.accuracyM ?? null,
    p_client_request_id: d.clientRequestId,
  });

  if (error) {
    structuredLog("warn", "request.create_failed", { durationMs: Date.now() - started, code: error.code });
    return mapRpcError(error);
  }

  // Immediately run Round-1 matching/dispatch so online workers get offers right away
  const requestId = data?.id as string | undefined;
  const admin = createServiceRoleClient();
  if (requestId && admin) {
    try {
      await admin.rpc("dispatch_request_round", { p_request_id: requestId });

      // Fallback check: if RPC created 0 offers for a private request (e.g. desktop GPS accuracy > 500m),
      // run practical matcher with wider tolerance so nearby online skilled workers still get notified.
      const [{ count: offerCount }, { data: cat }] = await Promise.all([
        admin
          .from("request_offers")
          .select("id", { count: "exact", head: true })
          .eq("request_id", requestId),
        admin
          .from("service_categories")
          .select("type")
          .eq("id", d.categoryId)
          .maybeSingle(),
      ]);

      if ((offerCount ?? 0) === 0 && cat?.type === "private" && d.location.lat != null && d.location.lng != null) {
        const [{ data: wpRows }, { data: locRows }, { data: skillRows }, { data: activeJobs }] =
          await Promise.all([
            admin
              .from("worker_profiles")
              .select("user_id, approval, availability, capacity, profiles!inner(village_id)")
              .eq("approval", "approved")
              .eq("availability", true),
            admin.from("worker_locations").select("worker_id, lat, lng, accuracy_m, captured_at"),
            admin.from("worker_skills").select("worker_id, category_id"),
            admin
              .from("service_requests")
              .select("assignee_id")
              .in("status", ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION"])
              .not("assignee_id", "is", null),
          ]);

        const locMap = new Map((locRows ?? []).map((l) => [l.worker_id, l]));
        const skillsByWorker = new Map<string, string[]>();
        for (const s of skillRows ?? []) {
          const arr = skillsByWorker.get(s.worker_id) ?? [];
          arr.push(s.category_id);
          skillsByWorker.set(s.worker_id, arr);
        }
        const activeCountByWorker = new Map<string, number>();
        for (const j of activeJobs ?? []) {
          if (j.assignee_id) {
            activeCountByWorker.set(j.assignee_id, (activeCountByWorker.get(j.assignee_id) ?? 0) + 1);
          }
        }

        const candidates: WorkerCandidate[] = (wpRows ?? []).map((w) => {
          const prof = w.profiles as unknown as { village_id: string };
          const loc = locMap.get(w.user_id);
          return {
            workerId: w.user_id,
            villageId: prof.village_id,
            approval: w.approval,
            availability: w.availability,
            activeJobCount: activeCountByWorker.get(w.user_id) ?? 0,
            capacity: w.capacity,
            skillCategoryIds: skillsByWorker.get(w.user_id) ?? [],
            lat: loc?.lat ?? null,
            lng: loc?.lng ?? null,
            accuracyM: loc?.accuracy_m ?? null,
            capturedAt: loc?.captured_at ?? null,
          };
        });

        let ranked = selectEligibleWorkers({
          villageId: auth.profile.village_id,
          categoryId: d.categoryId,
          serviceLat: d.location.lat,
          serviceLng: d.location.lng,
          radiusKm: 25,
          candidates,
          config: {
            rounds: [
              { round: 1, radiusKm: 5, delaySeconds: 0 },
              { round: 2, radiusKm: 15, delaySeconds: 30 },
              { round: 3, radiusKm: 25, delaySeconds: 60 },
            ],
            maxAccuracyMeters: 50000,
            maxOffersPerRound: 10,
            escalateAfterSeconds: 90,
            staleLocationMinutes: 24 * 60,
          },
        });

        // If still 0 (e.g. desktop IP geolocation mismatch between resident and worker), match same-village skilled online workers
        if (ranked.length === 0) {
          ranked = candidates
            .filter(
              (c) =>
                c.villageId === auth.profile.village_id &&
                c.approval === "approved" &&
                c.availability &&
                c.activeJobCount < c.capacity &&
                c.skillCategoryIds.includes(d.categoryId)
            )
            .slice(0, 10)
            .map((c) => ({ workerId: c.workerId, distanceKm: 1.0 }));
        }

        if (ranked.length > 0) {
          const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
          await admin.from("request_offers").insert(
            ranked.map((r) => ({
              request_id: requestId,
              worker_id: r.workerId,
              round: 1,
              distance_km: r.distanceKm,
              status: "pending",
              expires_at: expiresAt,
            }))
          );
          await admin.from("notifications").insert(
            ranked.map((r) => ({
              recipient_id: r.workerId,
              request_id: requestId,
              event_key: `offer:${requestId}:${r.workerId}:1`,
            }))
          );
        }
      }
    } catch (dispatchErr) {
      structuredLog("warn", "request.immediate_dispatch_skipped", {
        requestId,
        error: dispatchErr instanceof Error ? dispatchErr.message : String(dispatchErr),
      });
    }
  }

  structuredLog("info", "request.created", {
    requestId,
    durationMs: Date.now() - started,
  });

  return ok(data, 201);
}
