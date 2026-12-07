"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Crosshair, MapPin, PlusCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { INDIA_STATES_AND_DISTRICTS } from "@/lib/data/india-locations";

interface VillageRow {
  id: string;
  name: string;
  state: string;
  district: string;
  active: boolean;
  center_lat: number | null;
  center_lng: number | null;
  service_radius_km: number;
}

export function AdminVillagesManager({
  initialVillages = [],
}: {
  initialVillages?: VillageRow[];
}) {
  const [villages, setVillages] = useState<VillageRow[]>(initialVillages);
  const [selectedState, setSelectedState] = useState("Telangana");
  const [selectedDistrict, setSelectedDistrict] = useState("Peddapalli");
  const [name, setName] = useState("");
  const [radiusKm, setRadiusKm] = useState("15");

  // GPS-verified coordinates (never typed manually or fabricated)
  const [verifiedCoords, setVerifiedCoords] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
  } | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  // Directory filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterState, setFilterState] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "paused">("all");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stateEntry =
    INDIA_STATES_AND_DISTRICTS.find((s) => s.state === selectedState) ??
    INDIA_STATES_AND_DISTRICTS[0];

  const loadVillages = useCallback(async () => {
    const res = await fetch("/api/admin/villages", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setVillages(j.data ?? []);
    }
  }, []);

  useEffect(() => {
    if (initialVillages.length === 0) {
      const timer = setTimeout(() => {
        void loadVillages();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [initialVillages.length, loadVillages]);

  function handleStateChange(nextState: string) {
    setSelectedState(nextState);
    const entry = INDIA_STATES_AND_DISTRICTS.find((s) => s.state === nextState);
    setSelectedDistrict(entry?.districts[0] ?? "");
  }

  function verifyGpsLocation() {
    setError(null);
    setNotice(null);
    if (!navigator.geolocation) {
      setError("GPS is unavailable in this browser. Please open Admin Settings on a GPS-enabled device.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setVerifiedCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
        });
        setGpsBusy(false);
        setNotice(`GPS location verified (±${Math.round(pos.coords.accuracy)} m accuracy).`);
      },
      () => {
        setGpsBusy(false);
        setError("Location permission denied. GPS verification is required to register a village boundary.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function addVillage(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!verifiedCoords) {
      setError("Please click 'Verify Location with GPS' before adding the village.");
      return;
    }

    setBusy(true);
    const res = await fetch("/api/admin/villages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: selectedState,
        district: selectedDistrict,
        name: name.trim(),
        centerLat: verifiedCoords.lat,
        centerLng: verifiedCoords.lng,
        serviceRadiusKm: Number(radiusKm) || 15,
        active: true,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message ?? "Could not add village.");
      return;
    }
    setName("");
    setVerifiedCoords(null);
    setNotice("Village registered and active for residents and workers.");
    await loadVillages();
  }

  async function toggleActive(v: VillageRow) {
    const res = await fetch("/api/admin/villages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: v.id, active: !v.active }),
    });
    if (res.ok) {
      await loadVillages();
    }
  }

  const filteredVillages = villages.filter((v) => {
    if (filterState && v.state !== filterState) return false;
    if (filterStatus === "active" && !v.active) return false;
    if (filterStatus === "paused" && v.active) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.district.toLowerCase().includes(q) ||
      v.state.toLowerCase().includes(q)
    );
  });

  const uniqueStatesInDb = Array.from(new Set(villages.map((v) => v.state))).sort();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-emerald-600" />
            Add Supported Village (India)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {notice && (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {notice}
            </div>
          )}
          {error && (
            <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}
          <form onSubmit={addVillage} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="adm-state" className="block text-xs font-medium text-slate-700 mb-1">
                State / Union Territory
              </label>
              <select
                id="adm-state"
                value={selectedState}
                onChange={(e) => handleStateChange(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {INDIA_STATES_AND_DISTRICTS.map((s) => (
                  <option key={s.state} value={s.state}>
                    {s.state}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="adm-district" className="block text-xs font-medium text-slate-700 mb-1">
                District
              </label>
              <select
                id="adm-district"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {stateEntry.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="adm-village-name" className="block text-xs font-medium text-slate-700 mb-1">
                Village / Gram Panchayat Name
              </label>
              <Input
                id="adm-village-name"
                placeholder="e.g., Sultanabad"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="adm-radius" className="block text-xs font-medium text-slate-700 mb-1">
                Service Coverage Radius
              </label>
              <select
                id="adm-radius"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="5">5 km radius</option>
                <option value="10">10 km radius</option>
                <option value="15">15 km radius (Default)</option>
                <option value="25">25 km radius</option>
                <option value="50">50 km radius</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm">
                {verifiedCoords ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    GPS Verified (±{verifiedCoords.accuracyM} m)
                  </span>
                ) : (
                  <span className="text-slate-600">
                    GPS verification required (no manual coordinates)
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={verifyGpsLocation}
                  disabled={gpsBusy}
                >
                  <Crosshair className="h-4 w-4" />
                  {gpsBusy ? "Verifying GPS..." : "Verify Location with GPS"}
                </Button>
                <Button
                  type="submit"
                  variant="emerald"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={busy || !verifiedCoords}
                >
                  Add Village
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Registered Villages ({filteredVillages.length})
            </CardTitle>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                aria-label="Search villages"
                placeholder="Search by village, district, or state..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 min-h-[40px]"
              />
            </div>
            <select
              aria-label="Filter by state"
              value={filterState}
              onChange={(e) => setFilterState(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">All States</option>
              {uniqueStatesInDb.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as "all" | "active" | "paused")}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredVillages.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No villages match your filter.
            </p>
          ) : (
            filteredVillages.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{v.name}</p>
                  <p className="text-xs text-slate-500">
                    {v.district}, {v.state} • Coverage: {v.service_radius_km} km •{" "}
                    {v.center_lat !== null && v.center_lng !== null
                      ? "GPS Verified"
                      : "GPS Pending"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={v.active ? "emerald" : "outline"}
                  onClick={() => toggleActive(v)}
                >
                  {v.active ? "Active" : "Paused"}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
