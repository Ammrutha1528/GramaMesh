"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  AlertCircle,
  BellRing,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Power,
  ShieldAlert,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDistanceBand } from "@/lib/utils";
import { useHomeLang } from "@/components/home/LanguageContext";
import { playWorkerAlarmChime, unlockWorkerAlarmAudio } from "@/lib/audio/worker-alarm";
import type { RequestStatus, ServiceRequest, WorkerApprovalStatus } from "@/types/domain";

export interface WorkerOfferPreview {
  id: string;
  request_id: string;
  distance_km: number;
  expires_at: string;
  summary: string;
  priority: string;
  categoryTitle: string;
}

export interface WorkerDashboardInitialData {
  userId: string;
  displayName: string;
  approval: WorkerApprovalStatus;
  availability: boolean;
  hasFreshLocation: boolean;
  lastAccuracyM: number | null;
  lastCapturedAt: string | null;
  completedCount: number;
  averageRating: number | null;
  activeJob: ServiceRequest | null;
  offers: WorkerOfferPreview[];
}

function getSmartPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      () => {
        // Fallback to standard accuracy if high accuracy times out or fails indoors
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
    );
  });
}

export function WorkerDashboardClient({
  initial,
}: {
  initial: WorkerDashboardInitialData;
}) {
  const router = useRouter();
  const { lang } = useHomeLang();
  const te = lang === "te";

  const [state, setState] = useState<WorkerDashboardInitialData>(initial);
  const [busy, setBusy] = useState(false);
  const [offerBusyId, setOfferBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [alarmReason, setAlarmReason] = useState<string | null>(() =>
    initial.offers.length > 0
      ? `You have ${initial.offers.length} pending job offer${initial.offers.length === 1 ? "" : "s"}!`
      : initial.activeJob?.status === "ASSIGNED"
      ? `Assigned job waiting: ${initial.activeJob.summary}`
      : null
  );

  const syncFromApi = useCallback(async () => {
    const res = await fetch("/api/worker/offers", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (json?.data?.summary) {
        setState((prev) => ({
          ...prev,
          approval: json.data.summary.approval,
          availability: json.data.summary.availability,
          hasFreshLocation: json.data.summary.hasFreshLocation,
          completedCount: json.data.summary.completedCount,
          averageRating: json.data.summary.averageRating,
          activeJob: json.data.summary.activeJob,
          offers: json.data.offers ?? [],
        }));
      }
    }
  }, []);

  // Realtime subscription for incoming offers & assigned job changes
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`worker-dash-${state.userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "request_offers",
          filter: `worker_id=eq.${state.userId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setAlarmReason(
              te ? "కొత్త పని ఆఫర్ వచ్చింది!" : "New nearby job offer received!"
            );
            if (soundEnabled) playWorkerAlarmChime();
          }
          void syncFromApi();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_requests",
          filter: `assignee_id=eq.${state.userId}`,
        },
        (payload) => {
          const nextRow = payload.new as { status?: string; summary?: string } | null;
          if (nextRow?.status === "ASSIGNED") {
            setAlarmReason(
              te
                ? `మీకు కొత్త పని కేటాయించబడింది: ${nextRow.summary ?? ""}`
                : `New job assigned to you: ${nextRow.summary ?? "Service Request"}`
            );
            if (soundEnabled) playWorkerAlarmChime();
          }
          void syncFromApi();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [state.userId, soundEnabled, te, syncFromApi]);

  // Repeating alarm chime while an unacknowledged alert is active
  useEffect(() => {
    if (!alarmReason || !soundEnabled) return;
    const interval = setInterval(() => {
      playWorkerAlarmChime();
    }, 4500);
    return () => clearInterval(interval);
  }, [alarmReason, soundEnabled]);

  async function pushCurrentGps(): Promise<number> {
    const pos = await getSmartPosition();
    const accuracyM = Math.round(pos.coords.accuracy);
    const capturedAt = new Date(pos.timestamp).toISOString();

    const locRes = await fetch("/api/worker/location", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyM,
        capturedAt,
      }),
    });

    if (!locRes.ok) {
      const j = await locRes.json().catch(() => null);
      throw new Error(j?.error?.message ?? "Failed to save GPS location.");
    }

    setState((prev) => ({
      ...prev,
      hasFreshLocation: accuracyM <= 500,
      lastAccuracyM: accuracyM,
      lastCapturedAt: capturedAt,
    }));

    return accuracyM;
  }

  async function toggleAvailability(nextOnline: boolean) {
    setError(null);
    setGpsNotice(null);
    setBusy(true);

    try {
      if (nextOnline) {
        const accuracyM = await pushCurrentGps();
        const availRes = await fetch("/api/worker/availability", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ online: true }),
        });
        if (!availRes.ok) {
          const j = await availRes.json().catch(() => null);
          setError(j?.error?.message ?? "Failed to go online.");
          return;
        }
        setGpsNotice(
          accuracyM <= 500
            ? `Online! Live GPS active (±${accuracyM} m accuracy).`
            : `Online, but GPS accuracy is ±${accuracyM} m (> 500 m). Move near a window or outdoors and click Refresh GPS.`
        );
      } else {
        const res = await fetch("/api/worker/availability", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ online: false }),
        });
        if (!res.ok) {
          setError("Failed to go offline.");
          return;
        }
        setGpsNotice("You are now Offline. Location sharing stopped.");
      }
      await syncFromApi();
    } catch (err) {
      setError(
        err instanceof Error && err.message !== "Geolocation unsupported"
          ? "Location permission denied or GPS timed out. Please allow Location in your browser settings and try again."
          : "Geolocation is not supported in this browser."
      );
    } finally {
      setBusy(false);
    }
  }

  async function refreshGpsOnly() {
    setError(null);
    setGpsNotice(null);
    setBusy(true);
    try {
      const accuracyM = await pushCurrentGps();
      setGpsNotice(`GPS refreshed (±${accuracyM} m accuracy).`);
    } catch {
      setError("Could not refresh GPS. Ensure Location permission is allowed.");
    } finally {
      setBusy(false);
    }
  }

  async function acceptOffer(offer: WorkerOfferPreview) {
    setOfferBusyId(offer.id);
    setError(null);
    const res = await fetch(`/api/offers/${offer.id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operationId: crypto.randomUUID() }),
    });
    setOfferBusyId(null);

    if (res.status === 409) {
      setError("Job was already accepted by another nearby worker or offer expired.");
      await syncFromApi();
      return;
    }
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message ?? "Could not accept offer.");
      return;
    }
    router.push(`/worker/jobs/${offer.request_id}`);
  }

  async function declineOffer(offerId: string) {
    setOfferBusyId(offerId);
    await fetch(`/api/offers/${offerId}/decline`, { method: "POST" });
    setOfferBusyId(null);
    await syncFromApi();
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        {/* Header & Availability Switch */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {te ? `స్వాగతం, ${state.displayName}` : `Worker Dashboard — ${state.displayName}`}
            </h1>
            <p className="text-sm text-slate-600">
              {te
                ? "పని కోసం ఆన్‌లైన్ అవ్వండి మరియు దగ్గరలోని పనులను అంగీకరించండి."
                : "Go Online with GPS to receive nearby service offers in your village."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                unlockWorkerAlarmAudio();
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playWorkerAlarmChime();
              }}
              className={
                soundEnabled
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "text-slate-600"
              }
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled
                ? te
                  ? "అలారం ఆన్"
                  : "Alarm On"
                : te
                ? "మ్యూట్"
                : "Alarm Muted"}
            </Button>
            {state.availability && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={refreshGpsOnly}
              >
                <Crosshair className="h-4 w-4 text-emerald-600" />
                {te ? "GPS అప్‌డేట్" : "Refresh GPS"}
              </Button>
            )}
            <Button
              type="button"
              variant={state.availability ? "destructive" : "emerald"}
              className={state.availability ? "" : "bg-emerald-600 hover:bg-emerald-700 text-white"}
              disabled={busy || state.approval !== "approved"}
              onClick={() => toggleAvailability(!state.availability)}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
              {state.availability
                ? te
                  ? "ఆఫ్‌లైన్ అవ్వండి"
                  : "Go Offline"
                : te
                  ? "ఆన్‌లైన్ అవ్వండి (GPS)"
                  : "Go Online (Share GPS)"}
            </Button>
          </div>
        </motion.div>

        {state.approval !== "approved" && (
          <Card className="border-amber-300 bg-amber-50">
            <CardContent className="flex items-start gap-3 p-4 text-sm text-amber-950">
              <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold capitalize">Account Status: {state.approval}</p>
                <p className="mt-1">
                  Your worker account must be approved by a village administrator with assigned skills before you can go online or receive job offers.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {alarmReason && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white animate-bounce">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">
                  {te ? "కొత్త పని అలారం!" : "Incoming Job Alert!"}
                </p>
                <p className="text-xs text-amber-900">{alarmReason}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {state.activeJob && (
                <Link href={`/worker/jobs/${state.activeJob.id}`}>
                  <Button size="sm" variant="emerald" onClick={() => setAlarmReason(null)}>
                    {te ? "పని చూడండి" : "Open Assigned Job"}
                  </Button>
                </Link>
              )}
              <Button size="sm" variant="outline" onClick={() => setAlarmReason(null)}>
                {te ? "ఆపండి" : "Silence Alarm"}
              </Button>
            </div>
          </motion.div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {gpsNotice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{gpsNotice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Availability &amp; GPS</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {state.availability ? "Online" : "Offline"}
              </p>
              <p className="text-[11px] text-slate-500">
                {state.availability
                  ? state.hasFreshLocation
                    ? `GPS fresh (±${state.lastAccuracyM ?? "—"} m)`
                    : "GPS stale or > 500 m"
                  : "Location stopped"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Pending Offers</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{state.offers.length}</p>
              <p className="text-[11px] text-slate-500">Live village queue</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Completed Jobs</p>
              <p className="mt-1 text-lg font-bold flex items-center gap-1.5 text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {state.completedCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Rating</p>
              <p className="mt-1 text-lg font-bold flex items-center gap-1.5 text-slate-900">
                <Star className="h-4 w-4 text-amber-500" />
                {state.averageRating !== null ? state.averageRating.toFixed(1) : "No ratings"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Active Job */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Current Active Job</CardTitle>
            <Link href="/worker/offers" className="text-sm font-medium text-emerald-700 hover:underline">
              All Offers ({state.offers.length})
            </Link>
          </CardHeader>
          <CardContent>
            {state.activeJob ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{state.activeJob.summary}</p>
                  <p className="text-xs text-slate-500">
                    Ref: {state.activeJob.id.slice(0, 8)} • Priority: {state.activeJob.priority}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={state.activeJob.status as RequestStatus} />
                  <Link
                    href={`/worker/jobs/${state.activeJob.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
                  >
                    Open Job
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-sm text-slate-600 py-2">
                <Briefcase className="h-5 w-5 text-slate-400" />
                <span>No active job assigned right now.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Live Nearby Offers */}
        {state.offers.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Incoming Nearby Offers</h2>
            <div className="grid gap-3">
              {state.offers.map((offer) => (
                <Card key={offer.id} className="border-emerald-200">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          {offer.categoryTitle}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {formatDistanceBand(offer.distance_km)}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900">{offer.summary}</p>
                      <p className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <Clock className="h-3.5 w-3.5" />
                        Expires {new Date(offer.expires_at).toLocaleTimeString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={offerBusyId === offer.id}
                        onClick={() => declineOffer(offer.id)}
                      >
                        <X className="h-4 w-4" />
                        Decline
                      </Button>
                      <Button
                        type="button"
                        variant="emerald"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        disabled={offerBusyId === offer.id}
                        onClick={() => acceptOffer(offer)}
                      >
                        <Check className="h-4 w-4" />
                        Accept Job
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
