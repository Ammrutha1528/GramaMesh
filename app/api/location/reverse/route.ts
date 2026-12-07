import { NextRequest } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/api/responses";
import { haversineDistanceKm } from "@/lib/dispatch/haversine";

const reverseSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

interface CachedReverseEntry {
  placeName: string;
  matchedVillage: { id: string; name: string; district: string; distanceKm: number } | null;
  ts: number;
}

const REVERSE_CACHE = new Map<string, CachedReverseEntry>();
const REVERSE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes per ~110m grid cell

interface NominatimAddress {
  village?: string;
  hamlet?: string;
  suburb?: string;
  neighbourhood?: string;
  town?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
}

function formatNominatimPlace(addr?: NominatimAddress, displayName?: string): string | null {
  if (!addr) {
    return displayName ? displayName.split(",").slice(0, 2).join(", ").trim() : null;
  }
  const locality =
    addr.village ??
    addr.hamlet ??
    addr.neighbourhood ??
    addr.suburb ??
    addr.town ??
    addr.city ??
    addr.county;
  const region = addr.state_district ?? addr.state;
  if (locality && region && locality !== region) {
    return `${locality}, ${region}`;
  }
  if (locality) return locality;
  if (region) return region;
  return displayName ? displayName.split(",").slice(0, 2).join(", ").trim() : null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = reverseSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "Valid GPS coordinates (lat, lng) are required.");
  }

  const { lat, lng } = parsed.data;
  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = REVERSE_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < REVERSE_CACHE_TTL_MS) {
    return ok({
      placeName: cached.placeName,
      matchedVillage: cached.matchedVillage,
      lat,
      lng,
      cached: true,
    });
  }

  const supabase = await createServerSupabaseClient();

  let matchedVillage: { id: string; name: string; district: string; distanceKm: number } | null = null;
  if (supabase) {
    const { data: villages } = await supabase
      .from("villages")
      .select("id, name, district, center_lat, center_lng, service_radius_km")
      .eq("active", true);

    if (villages && villages.length > 0) {
      let bestDist = Number.POSITIVE_INFINITY;
      for (const v of villages) {
        if (v.center_lat == null || v.center_lng == null) continue;
        const dist = haversineDistanceKm(lat, lng, v.center_lat, v.center_lng);
        const radius = v.service_radius_km ?? 15;
        if (dist !== null && dist <= radius && dist < bestDist) {
          bestDist = dist;
          matchedVillage = {
            id: v.id,
            name: v.name,
            district: v.district,
            distanceKm: Math.round(dist * 100) / 100,
          };
        }
      }
    }
  }

  let reversePlace: string | null = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1`,
      {
        headers: {
          "User-Agent": "GramaMesh/1.0 (https://gramamesh.local)",
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        address?: NominatimAddress;
        display_name?: string;
      };
      reversePlace = formatNominatimPlace(json.address, json.display_name);
    }
  } catch {
    // Graceful fallback to matched village or formatted coordinates
  }

  const placeName =
    reversePlace ??
    (matchedVillage ? `${matchedVillage.name}, ${matchedVillage.district}` : `${lat.toFixed(4)}, ${lng.toFixed(4)}`);

  if (REVERSE_CACHE.size >= 500) {
    const oldestKey = REVERSE_CACHE.keys().next().value;
    if (oldestKey) REVERSE_CACHE.delete(oldestKey);
  }
  REVERSE_CACHE.set(cacheKey, {
    placeName,
    matchedVillage,
    ts: Date.now(),
  });

  return ok({
    placeName,
    matchedVillage,
    lat,
    lng,
    cached: false,
  });
}
