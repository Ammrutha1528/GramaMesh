"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Crosshair, AlertCircle, Users, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { getSharedLiveGps } from "@/lib/location/client-gps";
import type { LocationSource } from "@/types/domain";
import type { NearbyWorkerMarker } from "@/app/api/resident/nearby-workers/route";

export interface LocationValue {
  lat: number | null;
  lng: number | null;
  address: string;
  source: LocationSource;
  accuracyM: number | null;
}

export function LocationPickerMap({
  value,
  onChange,
  categoryId,
}: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  categoryId?: string;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  const workerLayerRef = useRef<unknown>(null);
  const leafletRef = useRef<unknown>(null);
  const latestValueRef = useRef<LocationValue>(value);
  const lastFetchedCellRef = useRef<string | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [detectedPlace, setDetectedPlace] = useState<string | null>(null);
  const [nearbyWorkers, setNearbyWorkers] = useState<NearbyWorkerMarker[]>([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);

  const renderWorkerPins = useCallback((workers: NearbyWorkerMarker[]) => {
    const L = leafletRef.current as typeof import("leaflet") | null;
    const layer = workerLayerRef.current as import("leaflet").LayerGroup | null;
    if (!L || !layer) return;

    layer.clearLayers();
    for (const w of workers) {
      const color = w.matchesCategory ? "#10B981" : "#475569";
      const ring = w.matchesCategory ? "rgba(16, 185, 129, 0.3)" : "rgba(71, 85, 105, 0.25)";
      const icon = L.divIcon({
        className: "gc-worker-pin",
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:${ring};"></span>
          <span style="position:relative;display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:9999px;background:${color};color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">W</span>
        </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const skillText = w.skills.length > 0 ? w.skills.join(", ") : "Verified Worker";
      const label = `${skillText} • ~${w.distanceKm} km away`;
      L.marker([w.lat, w.lng], { icon, interactive: true })
        .bindTooltip(label, { direction: "top", offset: [0, -10] })
        .addTo(layer);
    }
  }, []);

  const fetchNearbyWorkers = useCallback(
    async (lat: number, lng: number, force = false) => {
      // Throttle fetches to ~300m grid cells + categoryId to minimize server load
      const cellKey = `${lat.toFixed(3)},${lng.toFixed(3)},${categoryId ?? ""}`;
      if (!force && lastFetchedCellRef.current === cellKey) return;
      lastFetchedCellRef.current = cellKey;

      setLoadingWorkers(true);
      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
        });
        if (categoryId) params.set("categoryId", categoryId);
        if (force) params.set("fresh", "1");
        const res = await fetch(`/api/resident/nearby-workers?${params.toString()}`);
        if (res.ok) {
          const json = (await res.json()) as { data?: { workers?: NearbyWorkerMarker[] } };
          const list = json.data?.workers ?? [];
          setNearbyWorkers(list);
          renderWorkerPins(list);
        }
      } catch {
        // Keep previous worker markers on transient network error
      } finally {
        setLoadingWorkers(false);
      }
    },
    [categoryId, renderWorkerPins]
  );

  const applyCoordinates = useCallback(
    (
      lat: number,
      lng: number,
      accuracyM: number | null,
      source: LocationSource,
      placeName?: string | null,
      isApproximate = false
    ) => {
      const current = latestValueRef.current;
      // Only auto-fill address from accurate GPS (<= 1.5 km) so coarse IP estimates never inject a wrong city
      const nextAddress =
        !current.address.trim() && placeName && !isApproximate
          ? placeName
          : current.address;
      onChange({
        ...current,
        lat,
        lng,
        source,
        accuracyM,
        address: nextAddress,
      });

      const map = mapInstanceRef.current as { setView?: (c: [number, number], z: number) => void } | null;
      const marker = markerRef.current as { setLatLng?: (c: [number, number]) => void } | null;
      map?.setView?.([lat, lng], 15);
      marker?.setLatLng?.([lat, lng]);

      if (placeName) setDetectedPlace(placeName);
      void fetchNearbyWorkers(lat, lng, false);
    },
    [fetchNearbyWorkers, onChange]
  );

  useEffect(() => {
    let cancelled = false;

    async function initMapAndAutoLocate() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const L = (await import("leaflet")).default;
      leafletRef.current = L;

      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      if (cancelled || !mapContainerRef.current) return;

      const centerLat = latestValueRef.current.lat ?? 18.6161;
      const centerLng = latestValueRef.current.lng ?? 79.3812;

      const map = L.map(mapContainerRef.current).setView([centerLat, centerLng], 14);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const workerLayer = L.layerGroup().addTo(map);
      workerLayerRef.current = workerLayer;

      const markerIcon = L.divIcon({
        className: "gc-map-pin",
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#064E3B;border:3px solid #10B981;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker([centerLat, centerLng], {
        draggable: true,
        icon: markerIcon,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        const lat = Number(pos.lat.toFixed(6));
        const lng = Number(pos.lng.toFixed(6));
        onChange({
          ...latestValueRef.current,
          lat,
          lng,
          source: "pin",
          accuracyM: null,
        });
        setGpsStatus("Map pin updated");
        setGpsError(null);
        void fetchNearbyWorkers(lat, lng, false);
      });

      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        marker.setLatLng(e.latlng);
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onChange({
          ...latestValueRef.current,
          lat,
          lng,
          source: "pin",
          accuracyM: null,
        });
        setGpsStatus("Map pin placed");
        setGpsError(null);
        void fetchNearbyWorkers(lat, lng, false);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      // Auto-locate using shared cached GPS (no duplicate server calls)
      if (latestValueRef.current.lat === null && latestValueRef.current.source !== "manual") {
        setGpsStatus("Detecting your live location...");
        const shared = await getSharedLiveGps({ force: false, withPlaceName: true });
        if (!cancelled && shared) {
          applyCoordinates(
            shared.lat,
            shared.lng,
            shared.accuracyM,
            "gps",
            shared.placeName,
            shared.isApproximate
          );
          setGpsStatus(
            shared.isApproximate
              ? `Approximate network location (±${Math.round(shared.accuracyM / 1000)} km) — drag the green pin to your exact street`
              : `Live GPS active (±${shared.accuracyM} m)${shared.placeName ? ` • ${shared.placeName}` : ""}`
          );
        } else if (!cancelled) {
          setGpsStatus("Drag the pin or tap Use My Current GPS");
          void fetchNearbyWorkers(centerLat, centerLng, false);
        }
      } else if (latestValueRef.current.lat !== null && latestValueRef.current.lng !== null) {
        void fetchNearbyWorkers(latestValueRef.current.lat, latestValueRef.current.lng, false);
      }
    }

    void initMapAndAutoLocate();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function captureGps(force = true) {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        "Geolocation is not supported in this browser. Please drop a map pin or enter your address manually."
      );
      return;
    }

    setGpsStatus("Capturing live GPS...");
    const shared = await getSharedLiveGps({ force, withPlaceName: true });
    if (!shared) {
      setGpsStatus(null);
      setGpsError(
        "Location permission was denied or unavailable. You can place a pin on the map or enter your address manually below."
      );
      onChange({
        ...latestValueRef.current,
        lat: null,
        lng: null,
        source: "manual",
        accuracyM: null,
      });
      return;
    }

    applyCoordinates(
      shared.lat,
      shared.lng,
      shared.accuracyM,
      "gps",
      shared.placeName,
      shared.isApproximate
    );
    setGpsStatus(
      shared.isApproximate
        ? `Approximate network location (±${Math.round(shared.accuracyM / 1000)} km) — drag the green pin to your exact street`
        : `GPS captured (±${shared.accuracyM} m)${shared.placeName ? ` • ${shared.placeName}` : ""}`
    );
  }

  const matchingCount = nearbyWorkers.filter((w) => w.matchesCategory).length;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-[#064E3B]">
        <p className="font-semibold">Location Privacy Notice</p>
        <p className="mt-0.5 text-slate-700">
          Your exact address and coordinates are only shared with the verified worker who accepts your job (or village admin for civic/manual requests). Nearby worker pins are anonymized to ~100 m.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="emerald" onClick={() => void captureGps(true)}>
          <Crosshair className="h-4 w-4" />
          Use My Current GPS
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onChange({
              ...value,
              lat: null,
              lng: null,
              source: "manual",
              accuracyM: null,
            });
            setGpsStatus("Switched to manual address (no coordinates)");
            setGpsError(null);
          }}
        >
          <MapPin className="h-4 w-4" />
          Manual Address Only
        </Button>
      </div>

      {gpsStatus && (
        <p className="text-xs font-medium text-[#064E3B]">{gpsStatus}</p>
      )}
      {gpsError && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      {value.source !== "manual" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <Users className="h-3.5 w-3.5 text-[#064E3B]" />
              <span className="font-medium">
                {nearbyWorkers.length > 0
                  ? `${nearbyWorkers.length} online worker${nearbyWorkers.length === 1 ? "" : "s"} nearby${
                      categoryId ? ` (${matchingCount} matching skill)` : ""
                    }`
                  : "Checking nearby online workers..."}
              </span>
            </div>
            {value.lat !== null && value.lng !== null && (
              <button
                type="button"
                onClick={() => void fetchNearbyWorkers(value.lat!, value.lng!, true)}
                className="inline-flex items-center gap-1 font-medium text-[#064E3B] hover:underline cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loadingWorkers ? "animate-spin" : ""}`} />
                Refresh
              </button>
            )}
          </div>

          <div
            ref={mapContainerRef}
            className="h-60 w-full rounded-xl border border-slate-200 overflow-hidden z-0"
            aria-label="Interactive village location map with nearby workers"
          />

          <p className="text-xs text-slate-500">
            Green pin = your service spot. <span className="font-semibold text-emerald-700">W</span> pins = live online workers nearby.
            {detectedPlace ? ` Area: ${detectedPlace}.` : ""}
            {value.lat !== null && value.lng !== null
              ? ` (${value.lat.toFixed(5)}, ${value.lng.toFixed(5)})`
              : ""}
          </p>
        </div>
      )}

      <div>
        <label htmlFor="service-address" className="block text-sm font-medium text-[#0F172A] mb-1">
          Street / Landmark / House Details <span className="text-red-600">*</span>
        </label>
        <Textarea
          id="service-address"
          placeholder="e.g., Near Hanuman Temple, Ward 4, House 12-45"
          value={value.address}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
          required
        />
      </div>

      {value.source === "manual" && (
        <Input type="hidden" value="manual" readOnly />
      )}
    </div>
  );
}
