import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { adminResolveDisputeSchema, uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin"], "admin-resolve-dispute");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = adminResolveDisputeSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid dispute resolution");
  }

  const { data, error } = await auth.supabase.rpc("admin_resolve_dispute", {
    p_request_id: id,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
    p_worker_id: parsed.data.workerId ?? null,
  });

  if (error) return mapRpcError(error);
  return ok(data);
}
