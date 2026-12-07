"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Clock, HeartHandshake, AlertTriangle } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    eyebrow: "Why Villages Trust GramaMesh",
    title: "Fair work for local technicians, better care for your village",
    impacts: [
      {
        icon: ShieldCheck,
        title: "More Work for Local Technicians",
        description: "Verified electricians, plumbers, and mechanics get fair, nearby job offers without middlemen.",
      },
      {
        icon: Clock,
        title: "Faster Village Repairs",
        description: "Broken street lights, water leaks, and road issues are tracked clearly until fixed.",
      },
      {
        icon: HeartHandshake,
        title: "No Background Tracking",
        description: "Location is used only when you book a service or when a worker chooses to go Online.",
      },
    ],
    safetyTitle: "Safety Notice",
    safetyBody:
      "GramaMesh is for normal home repairs and village upkeep—not medical or fire emergencies. For live electric wires or serious danger, call emergency services immediately.",
  },
  te: {
    eyebrow: "గ్రామామెష్ ప్రయోజనాలు",
    title: "స్థానిక వర్కర్లకు ఉపాధి, గ్రామానికి మెరుగైన సేవలు",
    impacts: [
      {
        icon: ShieldCheck,
        title: "స్థానిక వర్కర్లకు ఎక్కువ పనులు",
        description: "దళారులు లేకుండానే గ్రామంలోని వర్కర్లకు దగ్గరలోని పనులు నేరుగా లభిస్తాయి.",
      },
      {
        icon: Clock,
        title: "గ్రామ సమస్యలకు వేగంగా పరిష్కారం",
        description: "వీధి దీపాలు, నీటి పైపులు, రోడ్ల మరమ్మతులు పూర్తయ్యే వరకు స్పష్టంగా ట్రాక్ అవుతాయి.",
      },
      {
        icon: HeartHandshake,
        title: "గోప్యతకు పూర్తి భద్రత",
        description: "మీరు సర్వీస్ బుక్ చేసినప్పుడు లేదా వర్కర్ ఆన్‌లైన్ అయినప్పుడు మాత్రమే లొకేషన్ తీసుకుంటాము.",
      },
    ],
    safetyTitle: "భద్రతా సూచన",
    safetyBody:
      "గ్రామామెష్ సాధారణ ఇంటి పనులు మరియు గ్రామ సమస్యల కోసం మాత్రమే. అగ్నిప్రమాదాలు, విద్యుత్ షాక్ లేదా వైద్య అత్యవసర పరిస్థితుల్లో వెంటనే అత్యవసర నంబర్లకు కాల్ చేయండి.",
  },
};

export function ImpactSection() {
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  return (
    <section className="border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
        <div>
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {t.eyebrow}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {s.sections.impactTitle}
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {t.impacts.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  className="rounded-xl border border-slate-200 bg-white p-6"
                >
                  <Icon className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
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

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-slate-800">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-slate-900">{t.safetyTitle}</p>
            <p className="mt-1 text-slate-700">{t.safetyBody}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
