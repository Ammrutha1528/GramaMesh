"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

export function CtaSection() {
  const { lang } = useHomeLang();
  const s = getAppStrings(lang);

  return (
    <section className="border-t border-slate-200 bg-slate-900 py-16 text-white sm:py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4 }}
          className="space-y-5"
        >
          <h2 className="text-2xl font-bold tracking-tight sm:text-4xl">{s.sections.ctaTitle}</h2>
          <p className="mx-auto max-w-xl text-sm text-slate-300 sm:text-base">{s.sections.ctaSub}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/register"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
            >
              {s.sections.ctaBtn}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[48px] items-center rounded-lg border border-slate-700 bg-slate-800 px-6 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              {s.nav.signIn}
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
