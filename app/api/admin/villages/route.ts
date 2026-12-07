import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { uuidSchema } from "@/lib/validation/schemas";

const createVillageSchema = z.object({
  state: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  name: z.string().trim().min(2).max(100),
  centerLat: z.number().finite().min(-90).max(90),
  centerLng: z.number().finite().min(-180).max(180),
  serviceRadiusKm: z.number().finite().positive().max(100).default(15),
  active: z.boolean().default(true),
});

export async function GET() {
  const auth = await requireApiAuth(["admin"], "admin-villages-read");
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.supabase
    .from("villages")
    .select("id, name, state, district, active, center_lat, center_lng, service_radius_km")
    .order("state", { ascending: true })
    .order("district", { ascending: true })
    .order("name", { ascending: true });

  if (error) return fail(500, "QUERY_FAILED", "Could not load villages");
  return ok(data ?? []);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-villages-create");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = createVillageSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid village data");
  }

  const d = parsed.data;
  const { data, error } = await auth.supabase
    .from("villages")
    .insert({
      state: d.state,
      district: d.district,
      name: d.name,
      center_lat: d.centerLat,
      center_lng: d.centerLng,
      service_radius_km: d.serviceRadiusKm,
      active: d.active,
    })
    .select("id, name, state, district, active, center_lat, center_lng, service_radius_km")
    .single();

  if (error) return fail(500, "INSERT_FAILED", "Could not add village");
  return ok(data, 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(["admin"], "admin-villages-update");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || !uuidSchema.safeParse(body.id).success) {
    return fail(400, "VALIDATION_ERROR", "Valid village id is required");
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.active === "boolean") updates.active = body.active;

  const { data, error } = await auth.supabase
    .from("villages")
    .update(updates)
    .eq("id", body.id)
    .select("id, name, state, district, active, center_lat, center_lng, service_radius_km")
    .single();

  if (error || !data) return fail(404, "NOT_FOUND", "Village not found");
  return ok(data);
}
