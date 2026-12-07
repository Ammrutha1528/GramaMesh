"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { LANGUAGE_OPTIONS, type AppLang } from "@/lib/i18n/translations";

export type HomeLang = AppLang;

interface HomeLangContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
}

const HomeLangContext = createContext<HomeLangContextValue>({
  lang: "en",
  setLang: () => {},
});

const VALID_CODES = new Set<string>(LANGUAGE_OPTIONS.map((o) => o.code));

export function HomeLanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>("en");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem("gm_home_lang");
        if (saved && VALID_CODES.has(saved)) {
          setLangState(saved as AppLang);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function setLang(next: AppLang) {
    setLangState(next);
    try {
      window.localStorage.setItem("gm_home_lang", next);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <HomeLangContext.Provider value={{ lang, setLang }}>
      {children}
    </HomeLangContext.Provider>
  );
}

export function useHomeLang() {
  return useContext(HomeLangContext);
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useHomeLang();
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 shadow-xs ${className}`}>
      <Globe className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
      <select
        aria-label="Select language"
        value={lang}
        onChange={(e) => setLang(e.target.value as AppLang)}
        className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
