import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { adminAnnouncementSchema } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireApiAuth(["admin"], "admin-announcements");
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.supabase
    .from("announcements")
    .select("*")
    .eq("village_id", auth.profile.village_id)
    .order("published_at", { ascending: false });

  if (error) return fail(500, "QUERY_FAILED", "Failed to load announcements");
  return ok(data ?? []);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-announcements-write");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = adminAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid announcement");
  }

  const { data, error } = await auth.supabase
    .from("announcements")
    .insert({
      village_id: auth.profile.village_id,
      author_id: auth.userId,
      title: parsed.data.title,
      body: parsed.data.body,
      expires_at: parsed.data.expiresAt ?? null,
    })
    .select("*")
    .single();

  if (error) return fail(500, "INSERT_FAILED", "Failed to publish announcement");
  return ok(data, 201);
}
