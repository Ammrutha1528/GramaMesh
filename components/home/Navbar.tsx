"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { GramaMeshLogo } from "@/components/shared/GramaMeshLogo";
import { LanguageSwitcher, useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang } = useHomeLang();
  const s = getAppStrings(lang);

  const links = [
    { href: "/#problems", label: s.nav.why },
    { href: "/#how-it-works", label: s.nav.how },
    { href: "/#services", label: s.nav.services },
    { href: "/#geomesh", label: s.nav.match },
    { href: "/#panels", label: s.nav.panels },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg">
          <GramaMeshLogo size="md" />
        </Link>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <LanguageSwitcher className="min-h-[38px]" />
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            {s.nav.signIn}
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
          >
            {s.nav.getStarted}
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher className="min-h-[38px]" />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-800"
            >
              {s.nav.signIn}
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white"
            >
              {s.nav.getStarted}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
