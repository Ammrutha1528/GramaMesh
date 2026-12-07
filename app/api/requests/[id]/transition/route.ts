import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { transitionStatusSchema, uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["worker"], "request-transition");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = transitionStatusSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid transition");
  }

  const { data, error } = await auth.supabase.rpc("transition_request_status", {
    p_request_id: id,
    p_to_status: parsed.data.toStatus,
    p_operation_id: parsed.data.operationId,
    p_note: parsed.data.note ?? null,
  });

  if (error) return mapRpcError(error);
  return ok(data);
}
