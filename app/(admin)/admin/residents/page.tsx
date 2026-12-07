import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";

async function AdminResidentsInner() {
  const ctx = await requireRole(["admin"]);
  const supabase = await createServerSupabaseClient();

  const { data: residents } = supabase
    ? await supabase
        .from("profiles")
        .select("id, display_name, phone, phone_verified_at, active, created_at")
        .eq("village_id", ctx.profile.village_id)
        .eq("role", "resident")
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Village Residents</h1>
        <p className="text-sm text-slate-600">
          Limited resident records scoped to your village. No credential or password access.
        </p>
      </div>

      <div className="grid gap-3">
        {(residents ?? []).map((r) => (
          <Card key={r.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <div>
                <p className="font-semibold">{r.display_name}</p>
                <p className="text-xs text-slate-500">
                  {r.phone ?? "No phone"} {r.phone_verified_at ? "(OTP Verified)" : ""} • Joined{" "}
                  {new Date(r.created_at).toLocaleDateString()}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  r.active ? "bg-emerald-50 text-[#064E3B]" : "bg-red-50 text-red-800"
                }`}
              >
                {r.active ? "Active" : "Suspended"}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function AdminResidentsPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-slate-200/70" />}>
      <AdminResidentsInner />
    </Suspense>
  );
}
