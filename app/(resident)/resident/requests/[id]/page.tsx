"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LiveTrackingMap } from "@/components/maps/LiveTrackingMap";
import { formatMinorCurrency } from "@/lib/utils";
import type {
  RequestEvent,
  RequestStatus,
  ReviewRecord,
  ServiceQuote,
  ServiceRequest,
} from "@/types/domain";

interface RequestDetailPayload {
  request: ServiceRequest;
  events: RequestEvent[];
  quotes: ServiceQuote[];
  review: ReviewRecord | null;
  assignee: { display_name: string; phone: string | null } | null;
}

export default function ResidentRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<RequestDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [cancelReason, setCancelReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const fetchDetail = useCallback(async () => {
    const res = await fetch(`/api/requests/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load request details.");
      setLoading(false);
      return;
    }
    const json = await res.json();
    setDetail(json.data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    const timerId = setTimeout(() => {
      void fetchDetail();
    }, 0);
    const supabase = createClient();
    if (!supabase) return () => clearTimeout(timerId);

    // Realtime is a hint to refetch canonical database state
    const channel = supabase
      .channel(`req-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "service_requests", filter: `id=eq.${id}` },
        () => fetchDetail()
      )
      .subscribe();

    const onFocus = () => fetchDetail();
    window.addEventListener("focus", onFocus);

    return () => {
      clearTimeout(timerId);
      window.removeEventListener("focus", onFocus);
      supabase.removeChannel(channel);
    };
  }, [id, fetchDetail]);

  async function handleCancel() {
    if (cancelReason.trim().length < 3) {
      setError("Please enter a cancellation reason.");
      return;
    }
    setActionBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: cancelReason.trim() }),
    });
    setActionBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to cancel request.");
      return;
    }
    await fetchDetail();
  }

  async function handleConfirm() {
    setActionBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operationId: crypto.randomUUID() }),
    });
    setActionBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to confirm completion.");
      return;
    }
    await fetchDetail();
  }

  async function handleDispute() {
    if (disputeReason.trim().length < 5) {
      setError("Please explain why you are disputing completion.");
      return;
    }
    setActionBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: disputeReason.trim() }),
    });
    setActionBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to submit dispute.");
      return;
    }
    await fetchDetail();
  }

  async function handleApproveQuote(quoteId: string) {
    setActionBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/quotes/${quoteId}/approve`, {
      method: "POST",
    });
    setActionBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to approve quote.");
      return;
    }
    await fetchDetail();
  }

  async function handleSubmitReview() {
    setActionBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment: comment.trim() }),
    });
    setActionBusy(false);
    if (!res.ok) {
      const j = await res.json();
      setError(j?.error?.message ?? "Failed to submit review.");
      return;
    }
    await fetchDetail();
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-xl bg-slate-200" />;
  }

  if (!detail) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error ?? "Request not found."}
      </div>
    );
  }

  const { request, events, quotes, review, assignee } = detail;
  const radiusKm = request.round === 3 ? 5 : request.round === 2 ? 3 : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-mono text-slate-500">REF {request.id.slice(0, 8)}</p>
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

      {/* Live Search Radius Indicator */}
      {request.status === "OPEN" && (
        <Card className="border-emerald-200 bg-emerald-50/70">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-[#064E3B]">
            <Clock className="h-5 w-5 shrink-0" />
            <span>
              Searching verified workers within <strong>{radiusKm} km</strong> (Round{" "}
              {Math.max(1, request.round)} of 3).
            </span>
          </CardContent>
        </Card>
      )}

      {/* Live Rapido-style Worker-to-Customer Tracking */}
      {assignee &&
        ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "AWAITING_CONFIRMATION"].includes(
          request.status
        ) && (
          <LiveTrackingMap
            requestId={request.id}
            workerName={assignee.display_name}
          />
        )}

      {/* Assigned Worker */}
      {assignee && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Assigned Technician</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold">{assignee.display_name}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-[#064E3B] border border-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Worker
              </span>
            </div>
            {assignee.phone && (
              <a
                href={`tel:${assignee.phone}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50"
              >
                <Phone className="h-4 w-4 text-[#064E3B]" />
                {assignee.phone}
              </a>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quotes / Cost Estimates */}
      {quotes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Service Cost Estimate</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quotes.map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <p className="font-semibold">
                    {formatMinorCurrency(q.amount_minor, q.currency)}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    Version {q.version} • Status: {q.status}
                  </p>
                </div>
                {q.status === "pending" && (
                  <Button
                    size="sm"
                    variant="emerald"
                    disabled={actionBusy}
                    onClick={() => handleApproveQuote(q.id)}
                  >
                    Approve Estimate
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Confirm or Dispute Completion */}
      {request.status === "AWAITING_CONFIRMATION" && (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="text-base">Confirm or Dispute Completion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              The worker marked this job as finished. Confirm completion if satisfied, or raise a dispute for admin review.
            </p>
            <Button onClick={handleConfirm} disabled={actionBusy} variant="emerald">
              <CheckCircle2 className="h-4 w-4" />
              Confirm Completion
            </Button>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <Textarea
                placeholder="Reason for dispute (if work is incomplete or unsatisfactory)..."
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
              />
              <Button onClick={handleDispute} disabled={actionBusy} variant="destructive">
                Dispute Completion
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rating after COMPLETED */}
      {request.status === "COMPLETED" && !review && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rate Your Service</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center cursor-pointer ${
                    star <= rating
                      ? "border-[#F59E0B] bg-amber-50 text-[#F59E0B]"
                      : "border-slate-200 text-slate-400"
                  }`}
                >
                  <Star className="h-5 w-5 fill-current" />
                </button>
              ))}
            </div>
            <Textarea
              placeholder="Optional feedback..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button onClick={handleSubmitReview} disabled={actionBusy}>
              Submit Rating
            </Button>
          </CardContent>
        </Card>
      )}

      {review && (
        <Card>
          <CardContent className="p-4 text-sm">
            <p className="font-semibold">Your Rating: {review.rating} / 5</p>
            {review.comment && <p className="mt-1 text-slate-600">{review.comment}</p>}
          </CardContent>
        </Card>
      )}

      {/* Cancel OPEN / PENDING_REVIEW */}
      {["OPEN", "PENDING_REVIEW", "ESCALATED"].includes(request.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cancel Request</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              placeholder="Reason for cancelling..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
            <Button variant="outline" onClick={handleCancel} disabled={actionBusy}>
              Cancel Request
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Event-derived Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 border-l-2 border-emerald-200 pl-4">
            {events.map((ev) => (
              <li key={ev.id} className="text-sm">
                <p className="font-semibold">{ev.to_status}</p>
                {ev.reason && <p className="text-slate-600">{ev.reason}</p>}
                <p className="text-xs text-slate-400">
                  {new Date(ev.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
