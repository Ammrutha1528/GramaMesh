import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { cancelRequestSchema, uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["resident"], "request-cancel");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = cancelRequestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid reason");
  }

  const { data, error } = await auth.supabase.rpc("cancel_service_request", {
    p_request_id: id,
    p_reason: parsed.data.reason,
  });

  if (error) return mapRpcError(error);
  return ok(data);
}
