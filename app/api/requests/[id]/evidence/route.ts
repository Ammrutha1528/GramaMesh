import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { attachEvidenceSchema, uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["worker", "resident"], "request-evidence");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const body = await req.json().catch(() => null);
  const parsed = attachEvidenceSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid evidence payload");
  }

  const { data: sr } = await auth.supabase
    .from("service_requests")
    .select("id, resident_id, assignee_id")
    .eq("id", id)
    .single();

  if (!sr || (sr.resident_id !== auth.userId && sr.assignee_id !== auth.userId)) {
    return fail(403, "FORBIDDEN", "Not authorized to attach media to this request");
  }

  const { data, error } = await auth.supabase
    .from("request_media")
    .insert({
      request_id: id,
      uploader_id: auth.userId,
      kind: parsed.data.kind,
      object_path: parsed.data.objectId,
    })
    .select("*")
    .single();

  if (error) return fail(500, "INSERT_FAILED", "Could not save media record");
  return ok(data, 201);
}
