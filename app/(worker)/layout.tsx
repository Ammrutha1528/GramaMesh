import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/shared/AppShell";

async function WorkerLayoutInner({ children }: { children: React.ReactNode }) {
  const ctx = await requireRole(["worker"]);
  const supabase = await createServerSupabaseClient();

  let villageName = "Pilot Village";
  let unreadCount = 0;

  if (supabase) {
    const [{ data: village }, { count }] = await Promise.all([
      supabase.from("villages").select("name").eq("id", ctx.profile.village_id).single(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", ctx.userId)
        .is("read_at", null),
    ]);
    if (village?.name) villageName = village.name;
    unreadCount = count ?? 0;
  }

  return (
    <AppShell
      role="worker"
      displayName={ctx.profile.display_name}
      villageName={villageName}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}

export default function WorkerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <WorkerLayoutInner>{children}</WorkerLayoutInner>
    </Suspense>
  );
}
