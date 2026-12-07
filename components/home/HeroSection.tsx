"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { VillageEcosystemCanvas } from "./village-3d/VillageEcosystemCanvas";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-[#F8FAFC]">
      {/* Subtle architectural SVG mesh background across the entire hero */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      >
        <defs>
          <pattern id="hero-arch-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hero-arch-grid)" />
      </svg>

      <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Side: Clean typography & CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="lg:col-span-5 space-y-6"
          >
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.08]">
              Every Need. One Connected Village.
            </h1>

            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              GramaMesh connects residents, verified local technicians, and village administration on a single location-aware platform—making household service requests and civic issue resolution fast, transparent, and accountable.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.99 }}>
                <a
                  href="#services"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                >
                  Explore Services
                  <ArrowRight className="h-4 w-4" />
                </a>
              </motion.div>

              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.99 }}>
                <Link
                  href="/register?role=worker"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                >
                  Join as a Worker
                </Link>
              </motion.div>
            </div>
          </motion.div>

          {/* Right Side: Interactive 3D Village Service Ecosystem */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-7"
          >
            <VillageEcosystemCanvas />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
