import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["worker"], "offer-decline");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid offer ID", "id");
  }

  const { error } = await auth.supabase.rpc("decline_request_offer", {
    p_offer_id: id,
  });

  if (error) return mapRpcError(error);
  return ok({ declined: true });
}
