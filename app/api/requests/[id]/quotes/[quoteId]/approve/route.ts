import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, mapRpcError, ok } from "@/lib/api/responses";
import { uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string; quoteId: string }> }
) {
  const auth = await requireApiAuth(["resident"], "quote-approve");
  if ("error" in auth) return auth.error;

  const { id, quoteId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(quoteId).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request or quote ID");
  }

  const { data, error } = await auth.supabase.rpc("approve_service_quote", {
    p_request_id: id,
    p_quote_id: quoteId,
  });

  if (error) return mapRpcError(error);
  return ok(data);
}
