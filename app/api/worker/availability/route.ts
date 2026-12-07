import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { workerAvailabilitySchema } from "@/lib/validation/schemas";

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(["worker"], "worker-availability");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = workerAvailabilitySchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "online boolean is required", "online");
  }

  const { data: wp } = await auth.supabase
    .from("worker_profiles")
    .select("approval")
    .eq("user_id", auth.userId)
    .single();

  if (!wp || wp.approval !== "approved") {
    return fail(403, "WORKER_NOT_APPROVED", "Worker account is not approved");
  }

  const db = createServiceRoleClient() ?? auth.supabase;

  const { data, error } = await db
    .from("worker_profiles")
    .update({
      availability: parsed.data.online,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", auth.userId)
    .select("*")
    .single();

  if (error) return fail(500, "UPDATE_FAILED", error.message || "Could not update availability");

  // Privacy policy: remove worker GPS when offline
  if (!parsed.data.online) {
    await db.from("worker_locations").delete().eq("worker_id", auth.userId);
  }

  return ok(data);
}
