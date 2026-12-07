"use client";

import { motion } from "framer-motion";
import { MapPin, Radio, ClipboardCheck } from "lucide-react";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

const COPY = {
  en: {
    eyebrow: "How It Works",
    title: "Get help in 3 easy steps",
    steps: [
      {
        step: "01",
        icon: MapPin,
        title: "Choose Service & Share Spot",
        description: "Pick what you need fixed, write a short note, and tap GPS or type your landmark.",
      },
      {
        step: "02",
        icon: Radio,
        title: "Nearby Worker Accepts",
        description: "Verified workers near your house see your request and the first one to accept takes the job.",
      },
      {
        step: "03",
        icon: ClipboardCheck,
        title: "Check Price & Confirm",
        description: "Approve the price before work starts, watch progress, and rate the service when done.",
      },
    ],
  },
  te: {
    eyebrow: "ఎలా పనిచేస్తుంది",
    title: "3 సులభమైన దశల్లో సహాయం పొందండి",
    steps: [
      {
        step: "01",
        icon: MapPin,
        title: "సేవ ఎంచుకుని చిరునామా ఇవ్వండి",
        description: "మీకు కావాల్సిన పనిని ఎంచుకుని, మీ ఇంటి దగ్గరి లొకేషన్ లేదా ల్యాండ్‌మార్క్ ఇవ్వండి.",
      },
      {
        step: "02",
        icon: Radio,
        title: "దగ్గరి వర్కర్ అంగీకరిస్తారు",
        description: "మీ ఇంటికి దగ్గరలో ఉన్న వర్కర్లకు మెసేజ్ వెళుతుంది. ముందుగా ఓకే చెప్పిన వారికి పని వస్తుంది.",
      },
      {
        step: "03",
        icon: ClipboardCheck,
        title: "ధర చూసి పని పూర్తి చేయండి",
        description: "పని మొదలయ్యే ముందు ధర అంగీకరించి, పని పూర్తయ్యాక కన్ఫర్మ్ మరియు రేటింగ్ ఇవ్వండి.",
      },
    ],
  },
};

export function HowItWorksSection() {
  const { lang } = useHomeLang();
  const t = lang === "te" ? COPY.te : COPY.en;
  const s = getAppStrings(lang);

  return (
    <section id="how-it-works" className="bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {t.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {s.sections.howTitle}
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {t.steps.map((s, idx) => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: idx * 0.1 }}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-400">
                    {s.step}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {s.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
