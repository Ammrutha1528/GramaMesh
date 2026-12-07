"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Home, Briefcase, LayoutDashboard, ArrowRight } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    eyebrow: "Who Uses GramaMesh",
    title: "Easy dashboards for residents, workers, and village leaders",
    panels: [
      {
        icon: Home,
        role: "For Residents",
        summary: "Book home repairs, report street or water issues, check price, and confirm finished work.",
        bullets: [
          "Easy 4-step request with GPS or landmark",
          "Live updates when a worker accepts and arrives",
          "Approve price before work starts",
        ],
        cta: "Register as Resident",
        href: "/register",
      },
      {
        icon: Briefcase,
        role: "For Workers",
        summary: "Turn Online when ready to work, accept nearby jobs, and grow your local income.",
        bullets: [
          "Simple Online / Offline switch",
          "See nearby job offers first",
          "Send cost estimates and completion photos",
        ],
        cta: "Join as a Worker",
        href: "/register?role=worker",
      },
      {
        icon: LayoutDashboard,
        role: "For Village Admin",
        summary: "Verify local workers, assign public issues, and keep track of village work.",
        bullets: [
          "Approve trusted village workers and skills",
          "Assign street light, water, and road repairs",
          "Add supported villages and post notices",
        ],
        cta: "Admin Sign In",
        href: "/login",
      },
    ],
  },
  te: {
    eyebrow: "ఎవరు ఉపయోగించవచ్చు",
    title: "గ్రామ ప్రజలు, వర్కర్లు మరియు అధికారుల కోసం వేర్వేరు విభాగాలు",
    panels: [
      {
        icon: Home,
        role: "గ్రామ ప్రజల కోసం",
        summary: "ఇంటి రిపేర్లు బుక్ చేయండి, వీధి సమస్యలు చెప్పండి, ధర చూసి పని కన్ఫర్మ్ చేయండి.",
        bullets: [
          "GPS లేదా ల్యాండ్‌మార్క్‌తో సులభమైన అభ్యర్థన",
          "వర్కర్ ఎప్పుడు వస్తారో లైవ్ అప్‌డేట్",
          "పని మొదలయ్యే ముందు ధర అంగీకారం",
        ],
        cta: "ప్రజలుగా నమోదు",
        href: "/register",
      },
      {
        icon: Briefcase,
        role: "వర్కర్ల కోసం",
        summary: "పని చేయడానికి సిద్ధంగా ఉన్నప్పుడు ఆన్‌లైన్ ఆన్ చేసి దగ్గరి పనులను పొందండి.",
        bullets: [
          "సులభమైన ఆన్‌లైన్ / ఆఫ్‌లైన్ స్విచ్",
          "మీ దగ్గరలో ఉన్న పనుల ఆఫర్లు చూడండి",
          "ధర వివరాలు మరియు పని ఫోటోలు పంపండి",
        ],
        cta: "వర్కర్‌గా చేరండి",
        href: "/register?role=worker",
      },
      {
        icon: LayoutDashboard,
        role: "గ్రామ అధికారుల కోసం",
        summary: "వర్కర్లను ధృవీకరించండి, గ్రామ సమస్యలను కేటాయించండి మరియు పనులను పర్యవేక్షించండి.",
        bullets: [
          "నమ్మకమైన వర్కర్లను ఆమోదించండి",
          "వీధి దీపాలు, నీరు, రోడ్ల పనులు కేటాయించండి",
          "కొత్త గ్రామాలను జోడించి ప్రకటనలు ఇవ్వండి",
        ],
        cta: "అడ్మిన్ లాగిన్",
        href: "/login",
      },
    ],
  },
};

export function PanelsSection() {
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  return (
    <section id="panels" className="border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {t.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {s.sections.panelsTitle}
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {t.panels.map((panel, idx) => {
            const Icon = panel.icon;
            return (
              <motion.div
                key={panel.role}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-6"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">
                    {panel.role}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">{panel.summary}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    {panel.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={panel.href}
                  className="mt-6 inline-flex min-h-[44px] items-center justify-between rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:border-emerald-600 hover:text-emerald-700 transition-colors"
                >
                  <span>{panel.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
