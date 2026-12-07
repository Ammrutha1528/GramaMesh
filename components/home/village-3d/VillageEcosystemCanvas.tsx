"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { VILLAGE_NODES } from "./VillageScene3D";
import { VillageFallbackSvg } from "./VillageFallbackSvg";

const DynamicVillageScene3D = dynamic(
  () => import("./VillageScene3D").then((m) => m.VillageScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-50 text-xs text-slate-500">
        Loading 3D village ecosystem...
      </div>
    ),
  }
);

const PHASES: Array<{ key: "request" | "dispatch" | "resolved"; label: string; dot: string }> = [
  { key: "request", label: "OPEN • Request Logged", dot: "bg-amber-500" },
  { key: "dispatch", label: "ASSIGNED • Worker Matched", dot: "bg-emerald-600" },
  { key: "resolved", label: "COMPLETED • Resident Confirmed", dot: "bg-emerald-500" },
];

export function VillageEcosystemCanvas() {
  const prefersReducedMotion = useReducedMotion();
  const [paused, setPaused] = useState<boolean>(false);
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState<string>("hub");
  const [phaseIndex, setPhaseIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (prefersReducedMotion) {
        setPaused(true);
      }
      try {
        const canvas = document.createElement("canvas");
        const gl =
          canvas.getContext("webgl2") || canvas.getContext("webgl");
        setWebglSupported(Boolean(gl));
      } catch {
        setWebglSupported(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      setPhaseIndex((prev) => (prev + 1) % PHASES.length);
    }, 3200);
    return () => clearInterval(interval);
  }, [paused]);

  const activePhase = PHASES[phaseIndex];
  const selectedNode =
    VILLAGE_NODES.find((n) => n.id === selectedId) ?? VILLAGE_NODES[0];

  return (
    <div className="relative flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Top SVG/HUD status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
          <span className={`h-2 w-2 rounded-full ${activePhase.dot}`} />
          <span>{activePhase.label}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] text-slate-500">
            Illustrative service network
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume 3D animation" : "Pause 3D animation"}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? "Play" : "Pause"}</span>
          </button>
        </div>
      </div>

      {/* 3D Canvas or SVG WebGL Fallback */}
      <div className="relative h-[320px] sm:h-[390px] lg:h-[430px] w-full min-w-0 overflow-hidden bg-[#F8FAFC]">
        {webglSupported === false ? (
          <VillageFallbackSvg activePhase={activePhase.key} />
        ) : webglSupported === true ? (
          <DynamicVillageScene3D
            paused={paused}
            selectedId={selectedId}
            activePhase={activePhase.key}
            onSelect={setSelectedId}
          />
        ) : (
          <div className="h-full w-full animate-pulse bg-slate-100" />
        )}

        {/* Selected Node Overlay Pill */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs shadow-xs">
            <span className="font-semibold text-slate-900">{selectedNode.label}</span>
            <span className="mx-1.5 text-slate-300">•</span>
            <span className="text-slate-600">{selectedNode.category}</span>
          </div>
          <span className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1 text-[11px] text-slate-500">
            Drag to orbit • Click nodes
          </span>
        </div>
      </div>

      {/* Quick node selector strip */}
      <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 py-2.5">
        {VILLAGE_NODES.filter((n) => n.kind !== "hub").map((node) => (
          <button
            key={node.id}
            type="button"
            onClick={() => setSelectedId(node.id)}
            className={`min-h-[32px] rounded-md px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
              selectedId === node.id
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {node.label}
          </button>
        ))}
      </div>
    </div>
  );
}
