"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, RefreshCw, Inbox } from "lucide-react";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

interface PublicCategory {
  id: string;
  slug: string;
  title: string;
  type: "private" | "civic";
  icon_key: string;
}

export function DynamicServicesSection() {
  const { lang } = useHomeLang();
  const s = getAppStrings(lang);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [filter, setFilter] = useState<"all" | "private" | "civic">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load service catalog");
      const json = await res.json();
      setCategories(json.data ?? []);
    } catch {
      setError("Unable to load village service categories right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timerId = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(timerId);
  }, [loadCategories]);

  const filtered =
    filter === "all" ? categories : categories.filter((c) => c.type === filter);

  return (
    <section id="services" className="border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {lang === "te" ? "అందుబాటులో ఉన్న సేవలు" : "Services"}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {s.sections.servicesTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {s.sections.servicesSub}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1" role="tablist" aria-label="Filter service categories">
            {(["all", "private", "civic"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] rounded-md px-3.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  filter === tab
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "all" ? "All Services" : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Loading Skeleton (layout-matched) */}
        {loading && (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading services">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
                  <div className="h-2.5 w-14 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
            <AlertCircle className="h-6 w-6 text-red-600" />
            <p className="mt-2 text-sm font-medium text-red-900">{error}</p>
            <button
              type="button"
              onClick={loadCategories}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-800 hover:bg-red-50 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filtered.length === 0 && (
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
            <Inbox className="h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No active categories found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try switching filters or check back once your village administrator activates categories.
            </p>
          </div>
        )}

        {/* Loaded Grid */}
        {!loading && !error && filtered.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.025, 0.25) }}
              >
                <Link
                  href={`/register?service=${encodeURIComponent(cat.slug)}`}
                  className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-600 transition-colors"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 group-hover:bg-emerald-50 group-hover:text-emerald-700 transition-colors">
                    <CategoryIcon iconKey={cat.icon_key} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {cat.title}
                    </p>
                    <p className="text-xs capitalize text-slate-500">{cat.type}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
