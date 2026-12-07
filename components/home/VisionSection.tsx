"use client";

import { motion } from "framer-motion";
import { Lock, Compass, CheckSquare } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    eyebrow: "Our Promise",
    title: "Simple, safe, and honest help for every home",
    subtitle: "We connect neighbors with verified local workers and help village leaders fix public problems faster.",
    principles: [
      {
        icon: Lock,
        title: "One Worker Per Job",
        text: "Once a worker accepts your request, it is locked to them so there is no confusion.",
      },
      {
        icon: Compass,
        title: "Your Address Stays Private",
        text: "Your home address is shared only with the worker who accepts your job—never in public.",
      },
      {
        icon: CheckSquare,
        title: "You Confirm Completion",
        text: "A job finishes only after you check the work and confirm it is done properly.",
      },
    ],
  },
  te: {
    eyebrow: "మా లక్ష్యం",
    title: "ప్రతి ఇంటికి సులభమైన, నమ్మకమైన సేవ",
    subtitle: "గ్రామంలోని నైపుణ్యం గల వర్కర్లను ప్రజలతో కలిపి, గ్రామ సమస్యలను త్వరగా పరిష్కరించడమే మా ఉద్దేశ్యం.",
    principles: [
      {
        icon: Lock,
        title: "ఒక పనికి ఒకే వర్కర్",
        text: "వర్కర్ పనిని అంగీకరించిన వెంటనే ఆ పని వారికి మాత్రమే కేటాయించబడుతుంది.",
      },
      {
        icon: Compass,
        title: "మీ చిరునామా సురక్షితం",
        text: "మీ ఇంటి చిరునామా పని అంగీకరించిన వర్కర్‌కు మాత్రమే కనిపిస్తుంది, బయటి వారికి కాదు.",
      },
      {
        icon: CheckSquare,
        title: "మీరు నిర్ధారించాకే పని పూర్తి",
        text: "పని పూర్తయిన తర్వాత మీరు చూసి సంతృప్తి చెందిన తర్వాతే పని ముగుస్తుంది.",
      },
    ],
  },
};

export function VisionSection() {
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  return (
    <section className="border-y border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-5"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {t.eyebrow}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {s.sections.visionTitle}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{t.subtitle}</p>
          </motion.div>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
            {t.principles.map((p, idx) => {
              const Icon = p.icon;
              return (
                <motion.div
                  key={p.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5"
                >
                  <Icon className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{p.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{p.text}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
