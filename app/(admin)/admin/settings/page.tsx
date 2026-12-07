import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminVillagesManager } from "@/components/admin/AdminVillagesManager";

async function AdminSettingsInner() {
  const ctx = await requireRole(["admin"]);
  const supabase = await createServerSupabaseClient();

  const [{ data: village }, { data: allVillages }] = supabase
    ? await Promise.all([
        supabase
          .from("villages")
          .select("name, state, district, active, radius_config")
          .eq("id", ctx.profile.village_id)
          .single(),
        supabase
          .from("villages")
          .select("id, name, state, district, active, center_lat, center_lng, service_radius_km")
          .order("state", { ascending: true })
          .order("district", { ascending: true })
          .order("name", { ascending: true }),
      ])
    : [{ data: null }, { data: [] }];

  const cfg = (village?.radius_config ?? {}) as {
    rounds?: Array<{ round: number; radiusKm: number; delaySeconds: number }>;
    escalateAfterSeconds?: number;
    maxOffersPerRound?: number;
    staleLocationMinutes?: number;
    maxAccuracyMeters?: number;
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Villages &amp; Dispatch Settings
        </h1>
        <p className="text-sm text-slate-600">
          Manage supported Indian villages with GPS verification and review active dispatch rules.
        </p>
      </div>

      <AdminVillagesManager initialVillages={allVillages ?? []} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Dispatch Rules — {village?.name ?? "Pilot Village"} ({village?.district ?? "Peddapalli"}, {village?.state ?? "Telangana"})
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3 text-sm">
          {(cfg.rounds ?? []).map((r) => (
            <div key={r.round} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Round {r.round}</p>
              <p className="font-semibold text-slate-900">
                {r.radiusKm} km radius <span className="text-xs font-normal text-slate-500">(at {r.delaySeconds}s)</span>
              </p>
            </div>
          ))}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Auto-Escalate to Admin</p>
            <p className="font-semibold text-slate-900">After {cfg.escalateAfterSeconds ?? 90} seconds</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Worker GPS Freshness</p>
            <p className="font-semibold text-slate-900">Max {cfg.staleLocationMinutes ?? 15} minutes old</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">GPS Accuracy Limit</p>
            <p className="font-semibold text-slate-900">Within {cfg.maxAccuracyMeters ?? 500} meters</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <AdminSettingsInner />
    </Suspense>
  );
}
