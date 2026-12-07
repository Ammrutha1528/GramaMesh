import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/shared/AppShell";

async function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const ctx = await requireRole(["admin"]);
  const supabase = await createServerSupabaseClient();

  let villageName = "Pilot Village";
  if (supabase) {
    const { data: village } = await supabase
      .from("villages")
      .select("name")
      .eq("id", ctx.profile.village_id)
      .single();
    if (village?.name) villageName = village.name;
  }

  return (
    <AppShell
      role="admin"
      displayName={ctx.profile.display_name}
      villageName={villageName}
    >
      {children}
    </AppShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
