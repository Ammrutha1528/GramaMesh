import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminRequestsClient, type AdminWorkerOption } from "@/components/admin/AdminRequestsClient";
import type { ServiceRequest } from "@/types/domain";

async function AdminRequestsInner() {
  const ctx = await requireRole(["admin"]);
  const supabase = await createServerSupabaseClient();
  const villageId = ctx.profile.village_id;

  const [{ data: requests }, { data: workers }] = supabase
    ? await Promise.all([
        supabase
          .from("service_requests")
          .select("*")
          .eq("village_id", villageId)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("worker_profiles")
          .select("user_id, profiles!inner(display_name, village_id)")
          .eq("approval", "approved")
          .eq("profiles.village_id", villageId),
      ])
    : [{ data: [] }, { data: [] }];

  const approvedWorkers: AdminWorkerOption[] = (workers ?? []).map((w) => {
    const p = w.profiles as unknown as { display_name?: string } | null;
    return {
      user_id: w.user_id,
      display_name: p?.display_name ?? w.user_id.slice(0, 8),
    };
  });

  return (
    <AdminRequestsClient
      initialRequests={(requests ?? []) as ServiceRequest[]}
      approvedWorkers={approvedWorkers}
    />
  );
}

export default function AdminRequestsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <AdminRequestsInner />
    </Suspense>
  );
}
