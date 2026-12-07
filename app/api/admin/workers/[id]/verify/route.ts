import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { adminVerifyWorkerSchema, uuidSchema } from "@/lib/validation/schemas";
import { notifyWorkerById } from "@/lib/notifications/dispatch-alerts";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin"], "admin-verify-worker");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid worker ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = adminVerifyWorkerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid decision");
  }

  const { data, error } = await auth.supabase.rpc("admin_verify_worker", {
    p_worker_id: id,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
    p_category_ids: parsed.data.categoryIds ?? null,
  });

  if (error) return mapRpcError(error);

  // Dispatch Email + SMS asynchronously so admin UI responds immediately
  void notifyWorkerById({
    workerId: id,
    subject: `GramaMesh Worker Verification: ${parsed.data.decision.toUpperCase()}`,
    message: `Hello! Your GramaMesh Service Worker account status is now "${parsed.data.decision}". Reason: ${parsed.data.reason}. Open GramaMesh to check your dashboard.`,
  });

  return ok({ worker: data });
}
