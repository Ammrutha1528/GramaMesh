import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { workerLocationSchema } from "@/lib/validation/schemas";

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth(["worker"], "worker-location");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = workerLocationSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", issue?.message ?? "Invalid coordinates");
  }

  const { lat, lng, accuracyM, capturedAt } = parsed.data;
  const db = createServiceRoleClient() ?? auth.supabase;
  const { error } = await db.from("worker_locations").upsert(
    {
      worker_id: auth.userId,
      lat,
      lng,
      accuracy_m: accuracyM,
      captured_at: capturedAt,
    },
    { onConflict: "worker_id" }
  );

  if (error) return fail(500, "UPSERT_FAILED", error.message || "Could not store worker location");
  return ok({ updated: true, capturedAt });
}
