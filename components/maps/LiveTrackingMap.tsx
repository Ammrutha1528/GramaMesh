"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Navigation, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface LiveLocationPayload {
  active: boolean;
  status: string;
  workerId: string | null;
  customer: { lat: number | null; lng: number | null; address: string } | null;
  worker: { lat: number; lng: number; accuracyM: number; capturedAt: string } | null;
  distanceKm: number | null;
  etaMinutes: number | null;
}

export function LiveTrackingMap({
  requestId,
  workerName,
}: {
  requestId: string;
  workerName: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);
  const leafletRef = useRef<unknown>(null);
  const customerMarkerRef = useRef<unknown>(null);
  const workerMarkerRef = useRef<unknown>(null);
  const lineRef = useRef<unknown>(null);
  const fittedRef = useRef(false);

  const [tracking, setTracking] = useState<LiveLocationPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const updateMapMarkers = useCallback(
    async (data: LiveLocationPayload) => {
      if (!containerRef.current) return;
      const L = (leafletRef.current as typeof import("leaflet") | null) ?? (await import("leaflet")).default;
      leafletRef.current = L;

      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const custLat = data.customer?.lat ?? data.worker?.lat ?? 18.6161;
      const custLng = data.customer?.lng ?? data.worker?.lng ?? 79.3812;

      if (!mapRef.current) {
        const map = L.map(containerRef.current).setView([custLat, custLng], 15);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);
        mapRef.current = map;
      }

      const map = mapRef.current as import("leaflet").Map;

      if (data.customer?.lat != null && data.customer?.lng != null) {
        const custIcon = L.divIcon({
          className: "gc-cust-pin",
          html: `<div style="width:24px;height:24px;border-radius:9999px;background:#064E3B;border:3px solid #10B981;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        if (!customerMarkerRef.current) {
          customerMarkerRef.current = L.marker([data.customer.lat, data.customer.lng], {
            icon: custIcon,
          })
            .bindTooltip("Your Service Location", { direction: "top", offset: [0, -10] })
            .addTo(map);
        } else {
          (customerMarkerRef.current as import("leaflet").Marker).setLatLng([
            data.customer.lat,
            data.customer.lng,
          ]);
        }
      }

      if (data.worker) {
        const workerIcon = L.divIcon({
          className: "gc-live-worker-pin",
          html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
            <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.35);"></span>
            <span style="position:relative;display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:#0F172A;color:#10B981;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);">W</span>
          </div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });
        const label = `${workerName}${
          data.distanceKm != null ? ` • ~${data.distanceKm} km away` : ""
        }`;
        if (!workerMarkerRef.current) {
          workerMarkerRef.current = L.marker([data.worker.lat, data.worker.lng], {
            icon: workerIcon,
          })
            .bindTooltip(label, { permanent: true, direction: "top", offset: [0, -14] })
            .addTo(map);
        } else {
          const m = workerMarkerRef.current as import("leaflet").Marker;
          m.setLatLng([data.worker.lat, data.worker.lng]);
          m.setTooltipContent(label);
        }

        if (data.customer?.lat != null && data.customer?.lng != null) {
          const pts: [number, number][] = [
            [data.worker.lat, data.worker.lng],
            [data.customer.lat, data.customer.lng],
          ];
          if (!lineRef.current) {
            lineRef.current = L.polyline(pts, {
              color: "#10B981",
              weight: 3,
              dashArray: "6 6",
            }).addTo(map);
          } else {
            (lineRef.current as import("leaflet").Polyline).setLatLngs(pts);
          }

          if (!fittedRef.current) {
            map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
            fittedRef.current = true;
          }
        } else if (!fittedRef.current) {
          map.setView([data.worker.lat, data.worker.lng], 15);
          fittedRef.current = true;
        }
      }
    },
    [workerName]
  );

  const fetchLiveLocation = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/requests/${requestId}/live-location`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: LiveLocationPayload };
        if (json.data) {
          setTracking(json.data);
          if (json.data.active && (json.data.worker || json.data.customer?.lat != null)) {
            await updateMapMarkers(json.data);
          }
        }
      }
    } finally {
      setRefreshing(false);
    }
  }, [requestId, updateMapMarkers]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchLiveLocation();
    }, 0);

    // Lightweight 15s fallback only while tab is visible
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLiveLocation();
      }
    }, 15000);

    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [fetchLiveLocation]);

  // Realtime subscription on worker_locations when workerId is known
  useEffect(() => {
    const workerId = tracking?.workerId;
    if (!workerId) return;
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`live-track-${requestId}-${workerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "worker_locations",
          filter: `worker_id=eq.${workerId}`,
        },
        () => void fetchLiveLocation()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [requestId, tracking?.workerId, fetchLiveLocation]);

  return (
    <Card className="border-emerald-200 shadow-sm overflow-hidden">
      <CardHeader className="pb-2 bg-gradient-to-r from-emerald-50 to-white border-b border-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <CardTitle className="text-base text-slate-900">
              Live Worker Tracking
            </CardTitle>
          </div>
          <button
            type="button"
            onClick={() => void fetchLiveLocation()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-[#064E3B] hover:bg-emerald-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-100 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <Navigation className="h-3.5 w-3.5 text-emerald-600" />
            {tracking?.worker ? (
              <span>
                <strong>{workerName}</strong> is{" "}
                {tracking.distanceKm != null ? (
                  <>
                    <strong>~{tracking.distanceKm} km</strong> away (Est.{" "}
                    <strong>{tracking.etaMinutes} min</strong>)
                  </>
                ) : (
                  "sharing live GPS"
                )}
              </span>
            ) : (
              <span>Waiting for worker&apos;s live GPS update...</span>
            )}
          </div>
          {tracking?.worker?.capturedAt && (
            <span className="text-slate-500">
              Updated {new Date(tracking.worker.capturedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div
          ref={containerRef}
          className="h-64 w-full z-0"
          aria-label="Live worker to customer tracking map"
        />

        {tracking?.customer?.address && (
          <div className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-600 bg-white border-t border-slate-100">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#064E3B]" />
            <span className="truncate">Destination: {tracking.customer.address}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
