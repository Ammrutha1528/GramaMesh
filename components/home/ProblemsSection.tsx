"use client";

import { motion } from "framer-motion";
import { PhoneOff, ShieldQuestion, EyeOff } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    eyebrow: "Common Village Problems",
    title: "Why finding help in the village is hard today",
    subtitle: "Getting a repair done or fixing a village problem still takes too many phone calls and waiting.",
    items: [
      {
        icon: PhoneOff,
        title: "Hard to Find Trusted Help",
        description: "People spend hours calling around to find an electrician or plumber who is free and nearby.",
      },
      {
        icon: ShieldQuestion,
        title: "No Clear Update or Price",
        description: "You don't know who accepted the work, when they will come, or how much it will cost.",
      },
      {
        icon: EyeOff,
        title: "Public Issues Take Too Long",
        description: "Broken street lights, water leaks, and road damage often go unreported or untracked.",
      },
    ],
  },
  te: {
    eyebrow: "గ్రామంలో సాధారణ సమస్యలు",
    title: "గ్రామంలో సహాయం పొందడం ఎందుకు కష్టంగా ఉంది",
    subtitle: "చిన్న రిపేర్ కోసం లేదా గ్రామ సమస్య కోసం చాలా ఫోన్లు చేసి ఎదురుచూడాల్సి వస్తోంది.",
    items: [
      {
        icon: PhoneOff,
        title: "నమ్మకమైన వర్కర్ దొరకడం కష్టం",
        description: "దగ్గరలో ఖాళీగా ఉన్న ఎలక్ట్రీషియన్ లేదా ప్లంబర్‌ను వెతకడానికి చాలా సమయం పడుతుంది.",
      },
      {
        icon: ShieldQuestion,
        title: "ధర మరియు సమయం తెలియదు",
        description: "ఎవరు పని ఒప్పుకున్నారు, ఎప్పుడు వస్తారు, ఎంత ఖర్చు అవుతుందో ముందే తెలియదు.",
      },
      {
        icon: EyeOff,
        title: "గ్రామ సమస్యలు పరిష్కారం కావు",
        description: "వీధి దీపాలు, నీటి పైపుల లీకేజీ లేదా రోడ్డు సమస్యలు ఎవరికి చెప్పాలో స్పష్టత ఉండదు.",
      },
    ],
  },
};

export function ProblemsSection() {
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  return (
    <section id="problems" className="bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {t.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {s.sections.problemsTitle}
          </h2>
          <p className="mt-3 text-base text-slate-600">{t.subtitle}</p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {t.items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
