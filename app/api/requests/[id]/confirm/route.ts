import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { operationSchema, uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["resident"], "request-confirm");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = operationSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "Valid operationId UUID is required");
  }

  const { data, error } = await auth.supabase.rpc("confirm_or_dispute_request", {
    p_request_id: id,
    p_action: "confirm",
    p_operation_id: parsed.data.operationId,
    p_reason: "Confirmed by resident",
  });

  if (error) return mapRpcError(error);
  return ok(data);
}
