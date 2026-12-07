import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ResidentDashboardClient } from "@/components/resident/ResidentDashboardClient";

async function ResidentDashboardInner() {
  const ctx = await requireRole(["resident"]);
  const supabase = await createServerSupabaseClient();

  const [
    { data: categories },
    { data: activeRequests },
    { count: completedCount },
    { count: unreadCount },
    { data: announcements },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("service_categories")
          .select("id, slug, title, type, icon_key")
          .eq("village_id", ctx.profile.village_id)
          .eq("active", true)
          .order("type", { ascending: false })
          .order("title", { ascending: true }),
        supabase
          .from("service_requests")
          .select("id, summary, status, priority, round, created_at")
          .eq("resident_id", ctx.userId)
          .not("status", "in", '("COMPLETED","CANCELLED","REJECTED")')
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("service_requests")
          .select("id", { count: "exact", head: true })
          .eq("resident_id", ctx.userId)
          .eq("status", "COMPLETED"),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", ctx.userId)
          .is("read_at", null),
        supabase
          .from("announcements")
          .select("id, title, body, published_at")
          .eq("village_id", ctx.profile.village_id)
          .order("published_at", { ascending: false })
          .limit(3),
      ])
    : [{ data: [] }, { data: [] }, { count: 0 }, { count: 0 }, { data: [] }];

  return (
    <ResidentDashboardClient
      userId={ctx.userId}
      displayName={ctx.profile.display_name}
      categories={categories ?? []}
      activeRequests={activeRequests ?? []}
      completedCount={completedCount ?? 0}
      unreadCount={unreadCount ?? 0}
      announcements={announcements ?? []}
    />
  );
}

export default function ResidentDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <ResidentDashboardInner />
    </Suspense>
  );
}
