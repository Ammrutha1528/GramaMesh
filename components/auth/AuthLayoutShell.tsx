"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GramaMeshLogo } from "@/components/shared/GramaMeshLogo";
import { LanguageSwitcher } from "@/components/home/LanguageContext";

export function AuthLayoutShell({
  children,
  tagline = "Every need. One connected village.",
  subtitle = "Connecting local needs with local expertise.",
}: {
  children: React.ReactNode;
  tagline?: string;
  subtitle?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(media.matches);
    const timer = window.setTimeout(sync, 0);
    media.addEventListener("change", sync);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (isDesktop && videoRef.current) {
      videoRef.current.muted = true;
      void videoRef.current.play().catch(() => {});
    }
  }, [isDesktop]);

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-2">
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <Link href="/">
              <GramaMeshLogo size="lg" />
            </Link>
            <LanguageSwitcher className="min-h-[38px]" />
          </div>
          {children}
        </div>
      </div>

      <div className="hidden lg:flex relative overflow-hidden bg-[#121619] rounded-l-[36px] flex-col justify-end p-10">
        {isDesktop && (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover object-[78%_center]"
            src="/hero-village.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onLoadedData={() => {
              if (videoRef.current?.paused) {
                void videoRef.current.play().catch(() => {});
              }
            }}
            aria-hidden="true"
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(16, 22, 25, 0.12) 0%, rgba(16, 22, 25, 0.25) 55%, rgba(16, 22, 25, 0.88) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-md space-y-2">
          <p className="text-2xl font-bold tracking-tight text-white">{tagline}</p>
          <p className="text-sm text-slate-300">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}
