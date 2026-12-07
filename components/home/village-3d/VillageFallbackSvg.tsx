"use client";

import { motion } from "framer-motion";

export function VillageFallbackSvg({
  activePhase,
}: {
  activePhase: "request" | "dispatch" | "resolved";
}) {
  const pulseColor =
    activePhase === "request"
      ? "#F59E0B"
      : activePhase === "dispatch"
        ? "#059669"
        : "#10B981";

  return (
    <svg
      viewBox="0 0 460 320"
      className="h-full w-full"
      role="img"
      aria-label="Illustrative isometric village service network"
    >
      <defs>
        <pattern id="fallback-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#CBD5E1" opacity="0.6" />
        </pattern>
      </defs>
      <rect width="460" height="320" fill="url(#fallback-grid)" rx="12" />

      {/* Isometric road cross */}
      <path d="M90 160 L230 90 L370 160 L230 230 Z" fill="#E2E8F0" stroke="#CBD5E1" />
      <line x1="150" y1="130" x2="310" y2="190" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
      <line x1="150" y1="190" x2="310" y2="130" stroke="#475569" strokeWidth="10" strokeLinecap="round" />

      {/* Network links */}
      <line x1="110" y1="90" x2="230" y2="160" stroke={pulseColor} strokeWidth="1.75" strokeDasharray="4 4" />
      <line x1="350" y1="90" x2="230" y2="160" stroke={pulseColor} strokeWidth="1.75" strokeDasharray="4 4" />
      <line x1="110" y1="230" x2="230" y2="160" stroke={pulseColor} strokeWidth="1.75" strokeDasharray="4 4" />
      <line x1="350" y1="230" x2="230" y2="160" stroke={pulseColor} strokeWidth="1.75" strokeDasharray="4 4" />

      {/* Hub */}
      <motion.circle
        cx="230"
        cy="160"
        r="24"
        fill="#0F172A"
        stroke="#10B981"
        strokeWidth="2.5"
        animate={{ scale: [1, 1.04, 1] }}
        transition={{ repeat: Infinity, duration: 2.5 }}
      />
      <text x="230" y="164" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">
        GramaMesh
      </text>

      {/* Nodes */}
      {[
        { x: 110, y: 90, label: "Electrical" },
        { x: 350, y: 90, label: "Public Water" },
        { x: 110, y: 230, label: "Home Repair" },
        { x: 350, y: 230, label: "Sanitation" },
      ].map((n) => (
        <g key={n.label} transform={`translate(${n.x}, ${n.y})`}>
          <rect x="-46" y="-14" width="92" height="28" rx="8" fill="#FFFFFF" stroke="#CBD5E1" />
          <text x="0" y="4" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="600">
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
