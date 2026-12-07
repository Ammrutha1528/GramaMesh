import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireApiAuth(undefined, "notifications-read");
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.supabase
    .from("notifications")
    .select("id, recipient_id, request_id, event_key, read_at, created_at, service_requests(summary, status)")
    .eq("recipient_id", auth.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return fail(500, "QUERY_FAILED", "Failed to load notifications");
  return ok(data ?? []);
}

export async function PATCH() {
  const auth = await requireApiAuth(undefined, "notifications-read-all");
  if ("error" in auth) return auth.error;

  const { error } = await auth.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", auth.userId)
    .is("read_at", null);

  if (error) return fail(500, "UPDATE_FAILED", "Failed to mark all notifications as read");
  return ok({ markedAll: true });
}

export async function DELETE() {
  const auth = await requireApiAuth(undefined, "notifications-clear");
  if ("error" in auth) return auth.error;

  const db = createServiceRoleClient() ?? auth.supabase;
  const { error } = await db
    .from("notifications")
    .delete()
    .eq("recipient_id", auth.userId);

  if (error) return fail(500, "DELETE_FAILED", "Failed to clear notifications");
  return ok({ cleared: true });
}
