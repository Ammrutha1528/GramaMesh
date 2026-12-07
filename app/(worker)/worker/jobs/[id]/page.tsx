"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, MapPin, Navigation, Phone, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatMinorCurrency } from "@/lib/utils";
import type { RequestStatus, ServiceQuote, ServiceRequest } from "@/types/domain";

interface WorkerJobDetail {
  request: ServiceRequest;
  location: { lat: number | null; lng: number | null; address: string; source: string } | null;
  resident: { display_name: string; phone: string | null } | null;
  quotes: ServiceQuote[];
  categoryType: "private" | "civic";
}

export default function WorkerJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<WorkerJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [quoteRupees, setQuoteRupees] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const loadJob = useCallback(async () => {
    const res = await fetch(`/api/requests/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setError("You are not authorized to view this job or it was reassigned.");
      setLoading(false);
      return;
    }
    const json = await res.json();
    setDetail(json.data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      void loadJob();
    }, 0);
    return () => clearTimeout(timerId);
  }, [loadJob]);

  // Share live GPS while worker is actively heading to or working on this job (throttled for low server load)
  useEffect(() => {
    const status = detail?.request?.status;
    if (!status || !["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"].includes(status)) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    let lastPushAt = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastPushAt < 20000) return;
        lastPushAt = now;
        void fetch("/api/worker/location", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyM: Math.round(pos.coords.accuracy),
            capturedAt: new Date(pos.timestamp).toISOString(),
          }),
        }).catch(() => undefined);
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [detail?.request?.status]);

  async function transition(toStatus: "EN_ROUTE" | "IN_PROGRESS" | "AWAITING_CONFIRMATION") {
    setBusy(true);
    setError(null);
    setInfo(null);
    const res = await fetch(`/api/requests/${id}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toStatus,
        operationId: crypto.randomUUID(),
        note: note.trim() || undefined,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Status transition failed.");
      return;
    }
    setNote("");
    setInfo(`Status updated to ${toStatus}.`);
    await loadJob();
  }

  async function submitQuote(e: React.FormEvent) {
    e.preventDefault();
    const rupees = Number(quoteRupees);
    if (!Number.isFinite(rupees) || rupees < 0) {
      setError("Enter a valid non-negative quote amount in INR.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/quotes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountMinor: Math.round(rupees * 100) }),
    });
    setBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to submit quote.");
      return;
    }
    setQuoteRupees("");
    setInfo("Cost estimate sent to resident for approval.");
    await loadJob();
  }

  async function handleEvidenceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);

    const intentRes = await fetch("/api/media/upload-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: id,
        mimeType: file.type,
        sizeBytes: file.size,
        kind: "completion_evidence",
      }),
    });
    if (!intentRes.ok) {
      const j = await intentRes.json();
      setError(j?.error?.message ?? "Upload validation failed.");
      setBusy(false);
      return;
    }
    const { data: intent } = await intentRes.json();
    const uploadRes = await fetch(intent.signedUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!uploadRes.ok) {
      setError("Failed to upload image to private storage.");
      setBusy(false);
      return;
    }
    const attachRes = await fetch(`/api/requests/${id}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ objectId: intent.objectPath, kind: "completion_evidence" }),
    });
    setBusy(false);
    if (!attachRes.ok) {
      setError("Failed to attach evidence record.");
      return;
    }
    setInfo("Completion photo uploaded securely.");
  }

  if (loading) return <div className="h-48 animate-pulse rounded-xl bg-slate-200" />;
  if (!detail) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error ?? "Job unavailable."}
      </div>
    );
  }

  const { request, location, resident, quotes, categoryType } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-mono text-slate-500">JOB {request.id.slice(0, 8)}</p>
          <h1 className="text-2xl font-bold">{request.summary}</h1>
        </div>
        <StatusBadge status={request.status as RequestStatus} />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {info && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-[#064E3B]">
          {info}
        </div>
      )}

      {/* Authorized Location & Contact */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Authorized Service Location &amp; Contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-slate-700">{request.description}</p>
          {location && (
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 space-y-2">
              <p className="flex items-start gap-2 font-medium">
                <MapPin className="h-4 w-4 shrink-0 text-[#064E3B] mt-0.5" />
                <span>{location.address}</span>
              </p>
              {location.lat !== null && location.lng !== null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=17/${location.lat}/${location.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-medium text-white hover:bg-[#053D2E]"
                >
                  <Navigation className="h-4 w-4" />
                  Open Navigation Map
                </a>
              )}
            </div>
          )}
          {resident && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span>Resident: <strong>{resident.display_name}</strong></span>
              {resident.phone && (
                <a
                  href={`tel:${resident.phone}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3 font-medium hover:bg-slate-50"
                >
                  <Phone className="h-4 w-4 text-[#064E3B]" />
                  {resident.phone}
                </a>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lifecycle Actions */}
      {["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"].includes(request.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Progress &amp; Completion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Optional progress or completion note..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              {request.status === "ASSIGNED" && (
                <Button variant="outline" disabled={busy} onClick={() => transition("EN_ROUTE")}>
                  Mark En Route
                </Button>
              )}
              {(request.status === "ASSIGNED" || request.status === "EN_ROUTE") && (
                <Button variant="default" disabled={busy} onClick={() => transition("IN_PROGRESS")}>
                  Start Work (In Progress)
                </Button>
              )}
              {request.status === "IN_PROGRESS" && (
                <Button
                  variant="emerald"
                  disabled={busy}
                  onClick={() => transition("AWAITING_CONFIRMATION")}
                >
                  Mark Work Complete (Request Confirmation)
                </Button>
              )}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <label className="block text-sm font-medium mb-2">
                Completion Photo Evidence (JPEG/PNG/WebP, max 5 MB)
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium cursor-pointer hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                Upload Evidence Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleEvidenceUpload}
                />
              </label>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quote Form (Private jobs only) */}
      {categoryType === "private" && ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"].includes(request.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Service Cost Estimate (INR)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={submitQuote} className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="number"
                min="0"
                step="1"
                placeholder="Amount in INR (e.g., 350)"
                value={quoteRupees}
                onChange={(e) => setQuoteRupees(e.target.value)}
                required
              />
              <Button type="submit" disabled={busy}>
                Send Estimate
              </Button>
            </form>
            {quotes.length > 0 && (
              <div className="space-y-2 text-sm">
                {quotes.map((q) => (
                  <div key={q.id} className="flex justify-between rounded-lg bg-slate-50 p-2.5">
                    <span>{formatMinorCurrency(q.amount_minor, q.currency)} (v{q.version})</span>
                    <span className="capitalize font-medium">{q.status}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
