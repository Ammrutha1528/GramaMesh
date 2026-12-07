import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { operationSchema, uuidSchema } from "@/lib/validation/schemas";
import { structuredLog } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const started = Date.now();
  const auth = await requireApiAuth(["worker"], "offer-accept");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid offer ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = operationSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "Valid operationId UUID is required");
  }

  const { data, error } = await auth.supabase.rpc("accept_request_offer", {
    p_offer_id: id,
    p_operation_id: parsed.data.operationId,
  });

  if (error) {
    structuredLog("warn", "offer.accept_failed", {
      offerId: id,
      durationMs: Date.now() - started,
      code: error.code,
    });
    return mapRpcError(error);
  }

  structuredLog("info", "offer.accepted", {
    requestId: data?.id,
    durationMs: Date.now() - started,
  });
  return ok(data);
}
