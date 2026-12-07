"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { motion } from "framer-motion";
import { useHomeLang } from "@/components/home/LanguageContext";
import { getAppStrings } from "@/lib/i18n/translations";
import "./gramamesh-hero.css";

type Props = {
  servicesHref: string;
  workerHref: string;
};

export default function GramaMeshHero({ servicesHref, workerHref }: Props) {
  const uid = useId().replace(/:/g, "");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { lang } = useHomeLang();
  const s = getAppStrings(lang);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = true;
      void video.play().catch(() => {});
    }
  }, []);

  return (
    <section className="gm-hero" aria-labelledby={uid + "-heading"}>
      <video
        ref={videoRef}
        className="gm-video-bg"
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
      <div className="gm-video-scrim" aria-hidden="true" />

      <div className="gm-inner">
        <motion.div
          className="gm-copy"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <h1 id={uid + "-heading"}>
            {s.hero.line1}
            <br />
            {s.hero.line2}{" "}
            <br />
            {s.hero.line3}
          </h1>
          <p>{s.hero.subtitle}</p>
          <div className="gm-actions">
            <a className="gm-primary" href={servicesHref}>
              {s.hero.primaryCta} <span aria-hidden="true">→</span>
            </a>
            <Link className="gm-secondary" href={workerHref}>
              {s.hero.secondaryCta}
            </Link>
          </div>
        </motion.div>
      </div>

      <div className="gm-status">
        <span className="gm-status-dot" />
        <span>
          {s.hero.status} <small>· GramaMesh</small>
        </span>
      </div>
    </section>
  );
}
