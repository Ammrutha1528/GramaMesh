import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { uuidSchema } from "@/lib/validation/schemas";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(undefined, "notifications-read");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid notification ID", "id");
  }

  const { data, error } = await auth.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("recipient_id", auth.userId)
    .select("id, read_at")
    .single();

  if (error || !data) return fail(404, "NOT_FOUND", "Notification not found");
  return ok(data);
}
