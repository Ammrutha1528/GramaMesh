export interface SharedGpsResult {
  lat: number;
  lng: number;
  accuracyM: number;
  isApproximate: boolean;
  placeName: string | null;
  capturedAt: string;
  fromCache: boolean;
}

interface CachedGpsPayload {
  lat: number;
  lng: number;
  accuracyM: number;
  placeName: string | null;
  capturedAt: string;
  ts: number;
}

const CACHE_KEY = "gramamesh:gps-cache-v1";
const DEFAULT_TTL_MS = 3 * 60 * 1000; // 3 minutes

let inFlightPromise: Promise<SharedGpsResult | null> | null = null;

function approxDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function readCachedGps(maxAgeMs = DEFAULT_TTL_MS): SharedGpsResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGpsPayload;
    if (
      typeof parsed.lat !== "number" ||
      typeof parsed.lng !== "number" ||
      Date.now() - parsed.ts > maxAgeMs
    ) {
      return null;
    }
    return {
      lat: parsed.lat,
      lng: parsed.lng,
      accuracyM: parsed.accuracyM,
      isApproximate: parsed.accuracyM > 1500,
      placeName: parsed.placeName,
      capturedAt: parsed.capturedAt,
      fromCache: true,
    };
  } catch {
    return null;
  }
}

function writeCachedGps(payload: CachedGpsPayload) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    if (payload.placeName) {
      sessionStorage.setItem(
        "gramamesh:live-location",
        JSON.stringify({ placeName: payload.placeName, ts: payload.ts })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function getSharedLiveGps(options?: {
  force?: boolean;
  maxAgeMs?: number;
  withPlaceName?: boolean;
}): Promise<SharedGpsResult | null> {
  if (typeof window === "undefined") return null;
  const force = options?.force ?? false;
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_TTL_MS;
  const withPlaceName = options?.withPlaceName ?? true;

  if (!force) {
    const cached = readCachedGps(maxAgeMs);
    if (cached && (!withPlaceName || cached.placeName)) {
      return cached;
    }
  }

  if (inFlightPromise && !force) {
    return inFlightPromise;
  }

  const run = async (): Promise<SharedGpsResult | null> => {
    if (!navigator.geolocation) return null;

    const pos = await new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        () => {
          navigator.geolocation.getCurrentPosition(
            resolve,
            () => resolve(null),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
          );
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
      );
    });

    if (!pos) return null;

    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));
    const accuracyM = Math.round(pos.coords.accuracy);
    const isApproximate = accuracyM > 1500;
    const capturedAt = new Date().toISOString();

    const prevCached = readCachedGps(10 * 60 * 1000);
    // Do not let a coarse IP/network estimate (> 1.5 km) overwrite a recent accurate GPS fix
    if (prevCached && !prevCached.isApproximate && isApproximate) {
      return prevCached;
    }

    let placeName: string | null = null;
    if (
      prevCached?.placeName &&
      approxDistanceMeters(lat, lng, prevCached.lat, prevCached.lng) < 150
    ) {
      placeName = prevCached.placeName;
    } else if (withPlaceName) {
      try {
        const res = await fetch("/api/location/reverse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lat, lng }),
        });
        if (res.ok) {
          const json = (await res.json()) as { data?: { placeName?: string } };
          placeName = json.data?.placeName ?? null;
        }
      } catch {
        // Keep null if reverse geocoding fails
      }
    }

    writeCachedGps({
      lat,
      lng,
      accuracyM,
      placeName,
      capturedAt,
      ts: Date.now(),
    });

    return {
      lat,
      lng,
      accuracyM,
      isApproximate,
      placeName,
      capturedAt,
      fromCache: false,
    };
  };

  inFlightPromise = run().finally(() => {
    inFlightPromise = null;
  });

  return inFlightPromise;
}
