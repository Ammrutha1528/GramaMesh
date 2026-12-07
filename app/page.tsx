"use client";

import { MotionConfig } from "framer-motion";
import { Navbar } from "@/components/home/Navbar";
import GramaMeshHero from "@/components/hero/GramaMeshHero";
import { ProblemsSection } from "@/components/home/ProblemsSection";
import { VisionSection } from "@/components/home/VisionSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { DynamicServicesSection } from "@/components/home/DynamicServicesSection";
import { GeoMeshDemoSection } from "@/components/home/GeoMeshDemoSection";
import { PanelsSection } from "@/components/home/PanelsSection";
import { ImpactSection } from "@/components/home/ImpactSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/home/Footer";

export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
        <Navbar />
        <main className="flex-1">
          <GramaMeshHero
            servicesHref="#services"
            workerHref="/register?role=worker"
          />
          <ProblemsSection />
          <VisionSection />
          <HowItWorksSection />
          <DynamicServicesSection />
          <GeoMeshDemoSection />
          <PanelsSection />
          <ImpactSection />
          <CtaSection />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
