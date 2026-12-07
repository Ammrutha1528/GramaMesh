import { NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/api/responses";
import { haversineDistanceKm } from "@/lib/dispatch/haversine";

const detectSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

const FALLBACK_VILLAGES = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Peddapalli Pilot Village",
    district: "Peddapalli",
    center_lat: 18.6161,
    center_lng: 79.3812,
    service_radius_km: 15,
  },
];

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = detectSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "Valid GPS coordinates (lat, lng) are required.");
  }

  const { lat, lng } = parsed.data;
  const supabase = await createServerSupabaseClient();

  let villages = FALLBACK_VILLAGES;
  if (supabase) {
    const { data, error } = await supabase
      .from("villages")
      .select("id, name, district, center_lat, center_lng, service_radius_km")
      .eq("active", true);

    if (!error && data && data.length > 0) {
      villages = data.map((v) => ({
        id: v.id,
        name: v.name,
        district: v.district,
        center_lat: v.center_lat ?? 18.6161,
        center_lng: v.center_lng ?? 79.3812,
        service_radius_km: v.service_radius_km ?? 15,
      }));
    }
  }

  let bestVillage: (typeof villages)[number] | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const v of villages) {
    const dist = haversineDistanceKm(lat, lng, v.center_lat, v.center_lng);
    if (dist !== null && dist <= v.service_radius_km && dist < bestDistance) {
      bestDistance = dist;
      bestVillage = v;
    }
  }

  if (!bestVillage) {
    return ok({
      available: false,
      village: null,
      message:
        "No GramaMesh service is available in your detected area yet. Please choose a supported village from the list or contact your village admin.",
    });
  }

  // Also check if active service categories exist in that village when Supabase is connected
  if (supabase) {
    const { count } = await supabase
      .from("service_categories")
      .select("id", { count: "exact", head: true })
      .eq("village_id", bestVillage.id)
      .eq("active", true);

    if (count === 0) {
      return ok({
        available: false,
        village: bestVillage,
        message: `Services are currently paused in ${bestVillage.name}. Please try again later or contact your village admin.`,
      });
    }
  }

  return ok({
    available: true,
    distanceKm: Math.round(bestDistance * 100) / 100,
    village: {
      id: bestVillage.id,
      name: bestVillage.name,
      district: bestVillage.district,
    },
    message: `Detected ${bestVillage.name} (${bestVillage.district}) — services are available here.`,
  });
}
