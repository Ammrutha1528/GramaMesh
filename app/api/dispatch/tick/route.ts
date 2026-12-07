import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { structuredLog } from "@/lib/utils";

/**
 * Scheduled backend dispatcher endpoint for timed radius expansion & escalation.
 * Protected by DISPATCH_SECRET bearer token.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.DISPATCH_SECRET;
  const authHeader = req.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return fail(401, "UNAUTHORIZED", "Invalid dispatch secret");
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return fail(503, "SERVICE_UNAVAILABLE", "Supabase service role not configured");
  }

  const nowIso = new Date().toISOString();
  const { data: dueRequests, error } = await admin
    .from("service_requests")
    .select("id")
    .eq("status", "OPEN")
    .lte("next_dispatch_at", nowIso)
    .order("next_dispatch_at", { ascending: true })
    .limit(50);

  if (error) {
    return fail(500, "DISPATCH_QUERY_FAILED", "Failed to query due requests");
  }

  const results: Array<{ requestId: string; result: unknown }> = [];
  for (const row of dueRequests ?? []) {
    const { data: res } = await admin.rpc("dispatch_request_round", {
      p_request_id: row.id,
    });
    results.push({ requestId: row.id, result: res });
  }

  // Also enforce 24h worker GPS retention cleanup
  await admin.rpc("purge_stale_worker_locations");

  structuredLog("info", "dispatch.tick", { processedCount: results.length });
  return ok({ processed: results.length, results });
}
