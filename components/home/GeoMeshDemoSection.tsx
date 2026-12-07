"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Lock, Radio, AlertTriangle } from "lucide-react";
import { haversineDistanceKm } from "@/lib/dispatch/haversine";

interface SimWorker {
  id: string;
  name: string;
  lat: number;
  lng: number;
  approved: boolean;
  online: boolean;
}

const SERVICE_PIN = { lat: 18.6161, lng: 79.3812 };

const SIM_WORKERS: SimWorker[] = [
  { id: "w1", name: "Ravi (Electrician)", lat: 18.622, lng: 79.383, approved: true, online: true },
  { id: "w2", name: "Suresh (Electrician)", lat: 18.634, lng: 79.392, approved: true, online: true },
  { id: "w3", name: "Kiran (Electrician)", lat: 18.651, lng: 79.402, approved: true, online: true },
];

const ROUNDS = [
  { round: 1, radiusKm: 1, label: "Round 1 (0s): 1 km" },
  { round: 2, radiusKm: 3, label: "Round 2 (30s): 3 km" },
  { round: 3, radiusKm: 5, label: "Round 3 (60s): 5 km" },
];

export function GeoMeshDemoSection() {
  const [roundIdx, setRoundIdx] = useState(0);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const activeRound = ROUNDS[roundIdx];

  const evaluated = SIM_WORKERS.map((w) => {
    const dist = haversineDistanceKm(SERVICE_PIN.lat, SERVICE_PIN.lng, w.lat, w.lng) ?? 0;
    const eligible = w.approved && w.online && dist <= activeRound.radiusKm;
    return { ...w, distanceKm: dist, eligible };
  }).sort((a, b) => a.distanceKm - b.distanceKm);

  return (
    <section id="geomesh" className="border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Interactive Algorithm Preview
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              GeoMesh Deterministic Dispatch
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Requests expand across 1 km, 3 km, and 5 km village rings using pure Haversine straight-line distance. Only online, approved workers with fresh GPS receive offers—and the first valid acceptance locks the job atomically.
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              {ROUNDS.map((r, i) => (
                <button
                  key={r.round}
                  type="button"
                  onClick={() => {
                    setRoundIdx(i);
                    setWinnerId(null);
                  }}
                  className={`min-h-[44px] rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                    roundIdx === i
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-500">
              Interactive demonstration using sample village coordinates—live dispatch runs inside PostgreSQL transactional locks.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Radio className="h-4 w-4 text-emerald-600" />
                  <span>Active Search Ring: {activeRound.radiusKm} km</span>
                </div>
                {winnerId ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    <Lock className="h-3.5 w-3.5" />
                    Locked Atomically (409 for others)
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    Status: OPEN
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {evaluated.map((w) => {
                  const isWinner = winnerId === w.id;
                  const isConflict = winnerId !== null && winnerId !== w.id;
                  return (
                    <motion.div
                      key={w.id}
                      layout
                      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                        isWinner
                          ? "border-emerald-600 bg-emerald-50/50"
                          : w.eligible
                            ? "border-slate-200 bg-white"
                            : "border-slate-100 bg-slate-50 opacity-70"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{w.name}</p>
                        <p className="text-xs text-slate-500">
                          Haversine distance: <strong>{w.distanceKm.toFixed(2)} km</strong> •{" "}
                          {w.eligible ? "Eligible in current ring" : "Outside current radius"}
                        </p>
                      </div>

                      {isWinner ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Assigned Winner
                        </span>
                      ) : isConflict && w.eligible ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          HTTP 409 Conflict
                        </span>
                      ) : w.eligible ? (
                        <button
                          type="button"
                          onClick={() => setWinnerId(w.id)}
                          className="min-h-[40px] rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          Simulate Accept
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Waiting for expansion</span>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
