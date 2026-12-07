import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { uuidSchema } from "@/lib/validation/schemas";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(undefined, "request-detail");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return fail(400, "VALIDATION_ERROR", "Invalid request ID", "id");
  }

  const { data: request, error } = await auth.supabase
    .from("service_requests")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !request) {
    return fail(404, "NOT_FOUND", "Service request not found or inaccessible");
  }

  const [{ data: events }, { data: quotes }, { data: review }, { data: location }, { data: cat }] =
    await Promise.all([
      auth.supabase
        .from("request_events")
        .select("*")
        .eq("request_id", id)
        .order("created_at", { ascending: true }),
      auth.supabase
        .from("service_quotes")
        .select("*")
        .eq("request_id", id)
        .order("version", { ascending: false }),
      auth.supabase.from("reviews").select("*").eq("request_id", id).maybeSingle(),
      auth.supabase.from("request_locations").select("*").eq("request_id", id).maybeSingle(),
      auth.supabase
        .from("service_categories")
        .select("type, title")
        .eq("id", request.category_id)
        .single(),
    ]);

  let assignee: { display_name: string; phone: string | null } | null = null;
  if (request.assignee_id) {
    const { data: p } = await auth.supabase
      .from("profiles")
      .select("display_name, phone")
      .eq("id", request.assignee_id)
      .maybeSingle();
    if (p) assignee = p;
  }

  let resident: { display_name: string; phone: string | null } | null = null;
  if (auth.profile.role === "worker" && request.assignee_id === auth.userId) {
    const { data: rp } = await auth.supabase
      .from("profiles")
      .select("display_name, phone")
      .eq("id", request.resident_id)
      .maybeSingle();
    if (rp) resident = rp;
  }

  return ok({
    request,
    events: events ?? [],
    quotes: quotes ?? [],
    review: review ?? null,
    location: location ?? null,
    categoryType: cat?.type ?? "private",
    categoryTitle: cat?.title ?? "Service",
    assignee,
    resident,
  });
}
