import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkerProfileClient } from "@/components/worker/WorkerProfileClient";

async function WorkerProfileInner() {
  const ctx = await requireRole(["worker"]);
  const supabase = await createServerSupabaseClient();

  const [{ data: wp }, { data: skills }, { data: village }] = supabase
    ? await Promise.all([
        supabase
          .from("worker_profiles")
          .select("approval, availability, capacity, updated_at")
          .eq("user_id", ctx.userId)
          .single(),
        supabase
          .from("worker_skills")
          .select("category_id, service_categories(title, type)")
          .eq("worker_id", ctx.userId),
        supabase
          .from("villages")
          .select("name, district")
          .eq("id", ctx.profile.village_id)
          .single(),
      ])
    : [{ data: null }, { data: [] }, { data: null }];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Worker Profile &amp; Verification</h1>
        <p className="text-sm text-slate-600">
          Complete view of your account, verification status, capacity, and assigned skills.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Account &amp; Verification Record
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <span className="text-slate-500">Role:</span>{" "}
            <strong className="capitalize">{ctx.profile.role}</strong>
          </div>
          <div>
            <span className="text-slate-500">Account Active:</span>{" "}
            <strong>{ctx.profile.active ? "Yes" : "Suspended"}</strong>
          </div>
          <div>
            <span className="text-slate-500">Village:</span>{" "}
            <strong>
              {village ? `${village.name} (${village.district})` : ctx.profile.village_id}
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Approval Status:</span>{" "}
            <strong className="capitalize">{wp?.approval ?? "pending"}</strong>
          </div>
          <div>
            <span className="text-slate-500">Availability:</span>{" "}
            <strong>{wp?.availability ? "Online" : "Offline"}</strong>
          </div>
          <div>
            <span className="text-slate-500">Active Job Capacity:</span>{" "}
            <strong>{wp?.capacity ?? 1}</strong>
          </div>
          <div>
            <span className="text-slate-500">Member Since:</span>{" "}
            <strong>{new Date(ctx.profile.created_at).toLocaleDateString()}</strong>
          </div>
          <div>
            <span className="text-slate-500">Profile Updated:</span>{" "}
            <strong>
              {wp?.updated_at ? new Date(wp.updated_at).toLocaleDateString() : "—"}
            </strong>
          </div>
        </CardContent>
      </Card>

      <WorkerProfileClient
        initialDisplayName={ctx.profile.display_name}
        initialPhone={ctx.profile.phone}
        initialPhoneVerifiedAt={ctx.profile.phone_verified_at}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assigned Service Skills</CardTitle>
        </CardHeader>
        <CardContent>
          {!skills || skills.length === 0 ? (
            <p className="text-sm text-slate-600">
              No skills assigned yet. A village administrator assigns approved skills during verification.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => {
                const cat = s.service_categories as unknown as { title?: string; type?: string } | null;
                return (
                  <span
                    key={s.category_id}
                    className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-800"
                  >
                    {cat?.title ?? s.category_id} {cat?.type ? `(${cat.type})` : ""}
                  </span>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function WorkerProfilePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <WorkerProfileInner />
    </Suspense>
  );
}
