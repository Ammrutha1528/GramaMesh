"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatNotificationEvent } from "@/lib/notifications/format";
import { cn } from "@/lib/utils";
import type { NotificationRecord } from "@/types/domain";

interface EnrichedNotification extends NotificationRecord {
  service_requests?: { summary?: string; status?: string } | null;
}

const TONE_STYLES = {
  emerald: {
    iconBg: "bg-emerald-100 text-emerald-800",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    border: "border-emerald-300",
  },
  blue: {
    iconBg: "bg-sky-100 text-sky-800",
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    border: "border-sky-300",
  },
  amber: {
    iconBg: "bg-amber-100 text-amber-800",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    border: "border-amber-300",
  },
  red: {
    iconBg: "bg-red-100 text-red-800",
    badge: "bg-red-50 text-red-800 border-red-200",
    border: "border-red-300",
  },
  slate: {
    iconBg: "bg-slate-100 text-slate-700",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    border: "border-slate-200",
  },
};

function ToneIcon({ tone }: { tone: keyof typeof TONE_STYLES }) {
  if (tone === "emerald") return <CheckCircle2 className="h-5 w-5" />;
  if (tone === "red") return <AlertTriangle className="h-5 w-5" />;
  if (tone === "amber") return <Clock className="h-5 w-5" />;
  return <Sparkles className="h-5 w-5" />;
}

export default function ResidentNotificationsPage() {
  const [items, setItems] = useState<EnrichedNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [markingAll, setMarkingAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) setItems(json.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function markRead(id: string) {
    const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      );
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    const res = await fetch("/api/notifications", { method: "PATCH" });
    setMarkingAll(false);
    if (res.ok) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    }
  }

  async function clearAll() {
    setClearingAll(true);
    const res = await fetch("/api/notifications", { method: "DELETE" });
    setClearingAll(false);
    if (res.ok) {
      setItems([]);
    }
  }

  const unreadCount = items.filter((n) => !n.read_at).length;
  const visibleItems = filter === "unread" ? items.filter((n) => !n.read_at) : items;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Alerts &amp; Notifications
          </h1>
          <p className="text-sm text-slate-600">
            {unreadCount > 0
              ? `You have ${unreadCount} unread update${unreadCount === 1 ? "" : "s"}.`
              : "All caught up with your service requests."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                filter === "all" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                filter === "unread" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <Button size="sm" variant="outline" onClick={markAllRead} disabled={markingAll}>
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          )}
          {items.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={clearAll}
              disabled={clearingAll}
              className="text-red-700 border-red-200 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Clear all
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title={filter === "unread" ? "No unread notifications" : "No alerts yet"}
          description="You will receive clear updates here when workers accept your request, arrive, or post cost estimates."
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((n) => {
            const summary = n.service_requests?.summary ?? null;
            const formatted = formatNotificationEvent(n.event_key, summary);
            const styles = TONE_STYLES[formatted.tone];
            const isUnread = !n.read_at;

            return (
              <Card
                key={n.id}
                className={cn(
                  "transition-all",
                  isUnread
                    ? `${styles.border} bg-white shadow-sm`
                    : "border-slate-200 bg-slate-50/60 opacity-85"
                )}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        styles.iconBg
                      )}
                    >
                      <ToneIcon tone={formatted.tone} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{formatted.title}</p>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                            styles.badge
                          )}
                        >
                          {formatted.badge}
                        </span>
                        {isUnread && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-label="Unread" />
                        )}
                      </div>
                      <p className="text-sm text-slate-600">{formatted.description}</p>
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-slate-500">
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                        {n.request_id && (
                          <Link
                            href={`/resident/requests/${n.request_id}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#064E3B] hover:underline"
                          >
                            View &amp; Track Request
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  {isUnread && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markRead(n.id)}
                      className="shrink-0 self-start sm:self-center"
                    >
                      <Check className="h-4 w-4" />
                      Mark read
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
