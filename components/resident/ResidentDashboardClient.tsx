"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Megaphone,
  PlusCircle,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { useHomeLang } from "@/components/home/LanguageContext";
import type { RequestStatus } from "@/types/domain";

interface DashboardCategory {
  id: string;
  slug: string;
  title: string;
  type: string;
  icon_key: string;
}

interface DashboardRequest {
  id: string;
  summary: string;
  status: string;
  priority: string;
  round: number;
  created_at: string;
}

interface DashboardAnnouncement {
  id: string;
  title: string;
  body: string;
  published_at: string;
}

export function ResidentDashboardClient({
  userId,
  displayName,
  categories,
  activeRequests,
  completedCount,
  unreadCount,
  announcements,
}: {
  userId: string;
  displayName: string;
  categories: DashboardCategory[];
  activeRequests: DashboardRequest[];
  completedCount: number;
  unreadCount: number;
  announcements: DashboardAnnouncement[];
}) {
  const router = useRouter();
  const { lang } = useHomeLang();
  const te = lang === "te";

  const [query, setQuery] = useState("");
  const [typeTab, setTypeTab] = useState<"all" | "private" | "civic">("all");

  // Realtime hint: refresh dashboard automatically when any of resident's requests change
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`resident-dash-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_requests",
          filter: `resident_id=eq.${userId}`,
        },
        () => {
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, router]);

  const filteredCategories = categories.filter((c) => {
    if (typeTab !== "all" && c.type !== typeTab) return false;
    if (!query.trim()) return true;
    return c.title.toLowerCase().includes(query.trim().toLowerCase());
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-8">
        {/* Header & Primary CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {te ? `నమస్కారం, ${displayName}` : `Hello, ${displayName}`}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              {te
                ? "ఇంటి పనులకు వర్కర్‌ను పిలవండి లేదా గ్రామ సమస్యలను తెలియజేయండి."
                : "Book trusted local workers for home repairs or report a village issue."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/resident/request/new"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              {te ? "కొత్త అభ్యర్థన" : "New Service Request"}
            </Link>
            <Link
              href="/resident/request/new?type=civic"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-950 hover:bg-amber-100 transition-colors"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              {te ? "గ్రామ సమస్య తెలపండి" : "Report Village Issue"}
            </Link>
          </div>
        </motion.div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{te ? "నడుస్తున్నవి" : "Active"}</p>
                <p className="text-xl font-bold text-slate-900">{activeRequests.length}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{te ? "పూర్తయినవి" : "Completed"}</p>
                <p className="text-xl font-bold text-slate-900">{completedCount}</p>
              </div>
            </CardContent>
          </Card>

          <Link href="/resident/notifications">
            <Card className="h-full hover:border-emerald-500 transition-colors">
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">{te ? "సూచనలు" : "Unread Alerts"}</p>
                  <p className="text-xl font-bold text-slate-900">{unreadCount}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Active Requests */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {te ? "ప్రస్తుత అభ్యర్థనలు" : "Active Requests"}
            </h2>
            <Link href="/resident/requests" className="text-sm font-medium text-emerald-700 hover:underline">
              {te ? "అన్నీ చూడండి" : "View all history"}
            </Link>
          </div>

          {activeRequests.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title={te ? "ప్రస్తుతం అభ్యర్థనలు లేవు" : "No active requests"}
              description={
                te
                  ? "ఇంటి పని లేదా గ్రామ సమస్యను నమోదు చేసి లైవ్ స్థితిని చూడండి."
                  : "Submit a home repair or village issue to track live dispatch and progress."
              }
              action={
                <Link
                  href="/resident/request/new"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <PlusCircle className="h-4 w-4" />
                  {te ? "మొదటి అభ్యర్థన చేయండి" : "Create First Request"}
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3">
              {activeRequests.map((req, idx) => (
                <motion.div
                  key={req.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                >
                  <Link href={`/resident/requests/${req.id}`}>
                    <Card className="hover:border-emerald-500 transition-colors">
                      <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{req.summary}</p>
                          <p className="text-xs text-slate-500">
                            Ref: {req.id.slice(0, 8)} • Priority: {req.priority} •{" "}
                            {new Date(req.created_at).toLocaleString()}
                          </p>
                        </div>
                        <StatusBadge status={req.status as RequestStatus} />
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* Searchable Service Grid */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {te ? "అందుబాటులో ఉన్న సేవలు" : "Available Services"}
            </h2>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  aria-label="Search services"
                  placeholder={te ? "సేవను వెతకండి..." : "Search services..."}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9 min-h-[40px] sm:w-52"
                />
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                {(["all", "private", "civic"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTypeTab(tab)}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold capitalize cursor-pointer ${
                      typeTab === tab
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab === "all" ? (te ? "అన్నీ" : "All") : tab === "private" ? (te ? "ఇంటి పనులు" : "Home") : (te ? "గ్రామ సేవలు" : "Civic")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredCategories.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }}
                whileHover={{ y: -2 }}
              >
                <Link href={`/resident/request/new?category=${cat.id}`} className="group block h-full">
                  <Card className="h-full group-hover:border-emerald-500 transition-colors">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                        <CategoryIcon iconKey={cat.icon_key} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{cat.title}</p>
                        <p className="text-xs capitalize text-slate-500">{cat.type}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Village Announcements */}
        {announcements.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-slate-900">
              <Megaphone className="h-5 w-5 text-emerald-600" />
              {te ? "గ్రామ ప్రకటనలు" : "Village Announcements"}
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {announcements.map((a) => (
                <Card key={a.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{a.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-600 line-clamp-3">{a.body}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {new Date(a.published_at).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </div>
    </MotionConfig>
  );
}
