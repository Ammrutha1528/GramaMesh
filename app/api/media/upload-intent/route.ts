import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { uploadIntentSchema } from "@/lib/validation/schemas";
import { createServiceRoleClient } from "@/lib/supabase/admin";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(undefined, "media-upload");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = uploadIntentSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", issue?.message ?? "Invalid upload parameters");
  }

  const { requestId, mimeType } = parsed.data;
  // Verify user is owner or assigned worker of the request
  const { data: sr } = await auth.supabase
    .from("service_requests")
    .select("id, village_id, resident_id, assignee_id")
    .eq("id", requestId)
    .single();

  if (!sr || (sr.resident_id !== auth.userId && sr.assignee_id !== auth.userId)) {
    return fail(403, "FORBIDDEN", "Not authorized to upload media for this request");
  }

  const ext = EXT_BY_MIME[mimeType];
  const objectPath = `${sr.village_id}/${sr.id}/${crypto.randomUUID()}.${ext}`;

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return fail(503, "STORAGE_UNAVAILABLE", "Storage signing requires SUPABASE_SERVICE_ROLE_KEY");
  }

  const { data: signed, error } = await adminClient.storage
    .from("request-media")
    .createSignedUploadUrl(objectPath);

  if (error || !signed) {
    return fail(500, "UPLOAD_INTENT_FAILED", "Could not create signed upload URL");
  }

  return ok({
    objectPath,
    signedUrl: signed.signedUrl,
    token: signed.token,
  });
}
