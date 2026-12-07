"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Briefcase, Check, Clock, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatDistanceBand } from "@/lib/utils";

interface OfferCardItem {
  id: string;
  request_id: string;
  distance_km: number;
  status: string;
  expires_at: string;
  categoryTitle: string;
  summary: string;
  priority: string;
}

export default function WorkerOffersPage() {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "error" | "info"; text: string } | null>(null);

  const loadOffers = useCallback(async () => {
    const res = await fetch("/api/worker/offers", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setOffers(json.data?.offers ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timerId = setTimeout(() => {
      void loadOffers();
    }, 0);
    const supabase = createClient();
    if (!supabase) return () => clearTimeout(timerId);

    const channel = supabase
      .channel("worker-offers-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "request_offers" },
        () => loadOffers()
      )
      .subscribe();

    return () => {
      clearTimeout(timerId);
      supabase.removeChannel(channel);
    };
  }, [loadOffers]);

  async function handleAccept(offer: OfferCardItem) {
    setBusyId(offer.id);
    setToast(null);
    const res = await fetch(`/api/offers/${offer.id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operationId: crypto.randomUUID() }),
    });
    const json = await res.json();
    setBusyId(null);

    if (res.status === 409) {
      setToast({
        type: "error",
        text: "Job is no longer available (another worker accepted or offer expired). Refreshing...",
      });
      await loadOffers();
      return;
    }

    if (!res.ok) {
      setToast({
        type: "error",
        text: json?.error?.message ?? "Could not accept offer.",
      });
      return;
    }

    router.push(`/worker/jobs/${offer.request_id}`);
  }

  async function handleDecline(offerId: string) {
    setBusyId(offerId);
    setToast(null);
    await fetch(`/api/offers/${offerId}/decline`, { method: "POST" });
    setBusyId(null);
    await loadOffers();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nearby Job Offers</h1>
        <p className="text-sm text-slate-600">
          First valid acceptance wins atomically. Exact address is revealed only after assignment.
        </p>
      </div>

      {toast && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
            toast.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-[#064E3B]"
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{toast.text}</span>
        </div>
      )}

      {loading ? (
        <div className="h-32 animate-pulse rounded-xl bg-slate-200" />
      ) : offers.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="No open offers right now"
          description="Make sure you are Online with fresh GPS on your dashboard to receive matching village requests."
        />
      ) : (
        <div className="grid gap-4">
          {offers.map((offer) => (
            <Card key={offer.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#064E3B]">
                      {offer.categoryTitle}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 capitalize">
                      {offer.priority}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      {formatDistanceBand(offer.distance_km)} ({offer.distance_km.toFixed(2)} km)
                    </span>
                  </div>
                  <p className="font-semibold text-[#0F172A]">{offer.summary}</p>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    Advisory expiry: {new Date(offer.expires_at).toLocaleTimeString()} (server time governs)
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busyId === offer.id}
                    onClick={() => handleDecline(offer.id)}
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </Button>
                  <Button
                    type="button"
                    variant="emerald"
                    disabled={busyId === offer.id}
                    onClick={() => handleAccept(offer)}
                  >
                    <Check className="h-4 w-4" />
                    Accept Job
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
