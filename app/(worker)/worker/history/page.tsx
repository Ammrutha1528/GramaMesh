import { Suspense } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import type { RequestStatus } from "@/types/domain";

async function WorkerHistoryInner() {
  const ctx = await requireRole(["worker"]);
  const supabase = await createServerSupabaseClient();

  const { data: jobs } = supabase
    ? await supabase
        .from("service_requests")
        .select("id, summary, status, priority, created_at")
        .eq("assignee_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: [] };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Job History</h1>

      {!jobs || jobs.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No jobs yet"
          description="Accepted and completed jobs will appear here."
        />
      ) : (
        <div className="grid gap-3">
          {jobs.map((job) => (
            <Link key={job.id} href={`/worker/jobs/${job.id}`}>
              <Card className="hover:border-[#10B981] transition-colors">
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">{job.summary}</p>
                    <p className="text-xs text-slate-500">
                      Ref: {job.id.slice(0, 8)} • {new Date(job.created_at).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={job.status as RequestStatus} />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WorkerHistoryPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-slate-200/70" />}>
      <WorkerHistoryInner />
    </Suspense>
  );
}
