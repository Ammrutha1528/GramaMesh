import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminWorkersClient, type AdminWorkerRow } from "@/components/admin/AdminWorkersClient";
import type { ServiceCategory } from "@/types/domain";

async function AdminWorkersInner({
  searchParams,
}: {
  searchParams: Promise<{ approval?: string }>;
}) {
  const ctx = await requireRole(["admin"]);
  const sp = await searchParams;
  const supabase = await createServerSupabaseClient();
  const villageId = ctx.profile.village_id;

  const [{ data: profiles }, { data: workerProfiles }, { data: skills }, { data: categories }] =
    supabase
      ? await Promise.all([
          supabase
            .from("profiles")
            .select("id, display_name, phone")
            .eq("village_id", villageId)
            .eq("role", "worker")
            .order("created_at", { ascending: false }),
          supabase.from("worker_profiles").select("user_id, approval, availability"),
          supabase.from("worker_skills").select("worker_id, category_id"),
          supabase
            .from("service_categories")
            .select("*")
            .eq("village_id", villageId)
            .eq("active", true)
            .order("title", { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const wpMap = new Map((workerProfiles ?? []).map((w) => [w.user_id, w]));
  const skillMap = new Map<string, string[]>();
  for (const s of skills ?? []) {
    const arr = skillMap.get(s.worker_id) ?? [];
    arr.push(s.category_id);
    skillMap.set(s.worker_id, arr);
  }

  const workers: AdminWorkerRow[] = (profiles ?? []).map((p) => {
    const wp = wpMap.get(p.id);
    return {
      user_id: p.id,
      display_name: p.display_name,
      phone: p.phone,
      approval: wp?.approval ?? "pending",
      availability: wp?.availability ?? false,
      skillIds: skillMap.get(p.id) ?? [],
    };
  });

  return (
    <AdminWorkersClient
      initialWorkers={workers}
      categories={(categories ?? []) as ServiceCategory[]}
      initialApprovalFilter={sp.approval ?? "all"}
    />
  );
}

export default function AdminWorkersPage(props: {
  searchParams: Promise<{ approval?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <AdminWorkersInner searchParams={props.searchParams} />
    </Suspense>
  );
}
