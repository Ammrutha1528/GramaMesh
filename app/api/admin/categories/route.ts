import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { adminCategorySchema, uuidSchema } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireApiAuth(["admin"], "admin-categories");
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.supabase
    .from("service_categories")
    .select("*")
    .eq("village_id", auth.profile.village_id)
    .order("type", { ascending: false })
    .order("title", { ascending: true });

  if (error) return fail(500, "QUERY_FAILED", "Could not load categories");
  return ok(data ?? []);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-categories-write");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = adminCategorySchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid category");
  }

  const { data, error } = await auth.supabase
    .from("service_categories")
    .insert({
      village_id: auth.profile.village_id,
      slug: parsed.data.slug,
      title: parsed.data.title,
      type: parsed.data.type,
      icon_key: parsed.data.icon_key,
      active: parsed.data.active,
    })
    .select("*")
    .single();

  if (error) return fail(500, "INSERT_FAILED", "Could not create category");
  return ok(data, 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-categories-write");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || !uuidSchema.safeParse(body.id).success) {
    return fail(400, "VALIDATION_ERROR", "Valid category id is required");
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.active === "boolean") updates.active = body.active;
  if (typeof body.title === "string" && body.title.trim().length >= 2) updates.title = body.title.trim();

  const { data, error } = await auth.supabase
    .from("service_categories")
    .update(updates)
    .eq("id", body.id)
    .eq("village_id", auth.profile.village_id)
    .select("*")
    .single();

  if (error || !data) return fail(404, "NOT_FOUND", "Category not found");
  return ok(data);
}
