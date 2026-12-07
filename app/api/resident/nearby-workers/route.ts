import { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/api/auth-guard";
import { fail, ok } from "@/lib/api/responses";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { haversineDistanceKm } from "@/lib/dispatch/haversine";

export interface NearbyWorkerMarker {
  markerId: string;
  lat: number;
  lng: number;
  distanceKm: number;
  skills: string[];
  matchesCategory: boolean;
}

const NEARBY_CACHE = new Map<string, { workers: NearbyWorkerMarker[]; ts: number }>();
const NEARBY_CACHE_TTL_MS = 5 * 1000; // 5s short cache for non-empty results

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["resident"], "resident-nearby-workers");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const categoryId = searchParams.get("categoryId") || "";
  const fresh = searchParams.get("fresh") === "1";

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return fail(400, "VALIDATION_ERROR", "Valid lat and lng query parameters are required.");
  }

  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)},${categoryId}`;
  const cached = !fresh ? NEARBY_CACHE.get(cacheKey) : undefined;
  if (cached && Date.now() - cached.ts < NEARBY_CACHE_TTL_MS) {
    return ok({ workers: cached.workers, cached: true });
  }

  const db = createServiceRoleClient();
  if (!db) {
    return ok({ workers: [], cached: false });
  }

  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [{ data: onlineWorkers }, { data: locations }, { data: skillRows }, { data: profiles }, { data: villages }] =
    await Promise.all([
      db
        .from("worker_profiles")
        .select("user_id")
        .eq("approval", "approved")
        .eq("availability", true),
      db
        .from("worker_locations")
        .select("worker_id, lat, lng, captured_at")
        .gte("captured_at", cutoffIso),
      db
        .from("worker_skills")
        .select("worker_id, category_id, service_categories(title)"),
      db
        .from("profiles")
        .select("id, village_id")
        .eq("role", "worker"),
      db
        .from("villages")
        .select("id, center_lat, center_lng")
        .eq("active", true),
    ]);

  const locByWorker = new Map<string, { lat: number; lng: number }>();
  for (const l of locations ?? []) {
    locByWorker.set(l.worker_id, { lat: l.lat, lng: l.lng });
  }

  const villageById = new Map<string, { lat: number; lng: number }>();
  for (const v of villages ?? []) {
    if (v.center_lat != null && v.center_lng != null) {
      villageById.set(v.id, { lat: v.center_lat, lng: v.center_lng });
    }
  }

  const villageByWorker = new Map<string, string>();
  for (const p of profiles ?? []) {
    if (p.village_id) villageByWorker.set(p.id, p.village_id);
  }

  const skillMap = new Map<string, { titles: string[]; categoryIds: Set<string> }>();
  for (const row of skillRows ?? []) {
    const entry = skillMap.get(row.worker_id) ?? { titles: [], categoryIds: new Set<string>() };
    entry.categoryIds.add(row.category_id);
    const cat = row.service_categories as unknown as { title?: string } | null;
    if (cat?.title) entry.titles.push(cat.title);
    skillMap.set(row.worker_id, entry);
  }

  const markers: NearbyWorkerMarker[] = [];
  let idx = 0;

  for (const w of onlineWorkers ?? []) {
    const directLoc = locByWorker.get(w.user_id);
    const vId = villageByWorker.get(w.user_id);
    const villageLoc = vId ? villageById.get(vId) : undefined;

    const workerLat = directLoc?.lat ?? villageLoc?.lat ?? null;
    const workerLng = directLoc?.lng ?? villageLoc?.lng ?? null;
    if (workerLat === null || workerLng === null) continue;

    const dist = haversineDistanceKm(lat, lng, workerLat, workerLng);
    // Show online workers within 25 km (or same village as resident)
    if (dist === null || (dist > 25 && vId !== auth.profile.village_id)) continue;

    const workerSkills = skillMap.get(w.user_id);
    const matchesCategory = categoryId ? Boolean(workerSkills?.categoryIds.has(categoryId)) : true;

    idx += 1;
    // Slight deterministic offset when falling back to village center so pins don't overlap
    const jitter = directLoc ? 0 : (idx % 5) * 0.0004;
    markers.push({
      markerId: `w-${idx}`,
      lat: Number((workerLat + jitter).toFixed(3)),
      lng: Number((workerLng + jitter).toFixed(3)),
      distanceKm: Math.round(dist * 10) / 10,
      skills: (workerSkills?.titles ?? []).slice(0, 3),
      matchesCategory,
    });
  }

  markers.sort((a, b) => {
    if (a.matchesCategory !== b.matchesCategory) return a.matchesCategory ? -1 : 1;
    return a.distanceKm - b.distanceKm;
  });
  const topMarkers = markers.slice(0, 25);

  if (topMarkers.length > 0) {
    if (NEARBY_CACHE.size >= 300) {
      const oldest = NEARBY_CACHE.keys().next().value;
      if (oldest) NEARBY_CACHE.delete(oldest);
    }
    NEARBY_CACHE.set(cacheKey, { workers: topMarkers, ts: Date.now() });
  }

  return ok({ workers: topMarkers, cached: false });
}
