import { DEFAULT_RADIUS_CONFIG, type VillageRadiusConfig } from "@/types/domain";
import { haversineDistanceKm, isValidCoordinate } from "./haversine";

export interface WorkerCandidate {
  workerId: string;
  villageId: string;
  approval: string;
  availability: boolean;
  activeJobCount: number;
  capacity: number;
  skillCategoryIds: string[];
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  capturedAt: string | null;
}

export interface RankedWorkerOffer {
  workerId: string;
  distanceKm: number;
}

export function isWorkerLocationFresh(
  capturedAt: string | null,
  accuracyM: number | null,
  nowMs: number,
  config: VillageRadiusConfig = DEFAULT_RADIUS_CONFIG
): boolean {
  if (!capturedAt || accuracyM === null || !Number.isFinite(accuracyM)) return false;
  if (accuracyM > config.maxAccuracyMeters) return false;
  const capturedMs = Date.parse(capturedAt);
  if (!Number.isFinite(capturedMs)) return false;
  const ageMinutes = (nowMs - capturedMs) / 60000;
  return ageMinutes >= -1 && ageMinutes <= config.staleLocationMinutes;
}

/**
 * Filters eligible workers in the same village with active matching skill,
 * capacity, fresh accurate location, and ranks by distance ASC, workerId ASC.
 */
export function selectEligibleWorkers(params: {
  villageId: string;
  categoryId: string;
  serviceLat: number;
  serviceLng: number;
  radiusKm: number;
  candidates: WorkerCandidate[];
  nowMs?: number;
  config?: VillageRadiusConfig;
}): RankedWorkerOffer[] {
  const {
    villageId,
    categoryId,
    serviceLat,
    serviceLng,
    radiusKm,
    candidates,
    nowMs = Date.now(),
    config = DEFAULT_RADIUS_CONFIG,
  } = params;

  if (!isValidCoordinate(serviceLat, serviceLng) || radiusKm <= 0) {
    return [];
  }

  const matched: RankedWorkerOffer[] = [];

  for (const worker of candidates) {
    if (worker.villageId !== villageId) continue;
    if (worker.approval !== "approved") continue;
    if (!worker.availability) continue;
    if (worker.activeJobCount >= worker.capacity) continue;
    if (!worker.skillCategoryIds.includes(categoryId)) continue;
    if (worker.lat === null || worker.lng === null) continue;
    if (!isWorkerLocationFresh(worker.capturedAt, worker.accuracyM, nowMs, config)) continue;

    const distanceKm = haversineDistanceKm(serviceLat, serviceLng, worker.lat, worker.lng);
    if (distanceKm === null || distanceKm > radiusKm) continue;

    matched.push({
      workerId: worker.workerId,
      distanceKm: Math.round(distanceKm * 1000) / 1000,
    });
  }

  matched.sort((a, b) => {
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return a.workerId.localeCompare(b.workerId);
  });

  return matched.slice(0, config.maxOffersPerRound);
}

export function computeDueRound(
  dispatchStartedAtIso: string | null,
  nowMs: number = Date.now(),
  config: VillageRadiusConfig = DEFAULT_RADIUS_CONFIG
): { round: number; radiusKm: number; shouldEscalate: boolean; nextDispatchAt: string | null } {
  if (!dispatchStartedAtIso) {
    const first = config.rounds[0];
    const next = config.rounds[1];
    return {
      round: first.round,
      radiusKm: first.radiusKm,
      shouldEscalate: false,
      nextDispatchAt: next ? new Date(nowMs + next.delaySeconds * 1000).toISOString() : null,
    };
  }

  const startedMs = Date.parse(dispatchStartedAtIso);
  const elapsedSec = Math.max(0, (nowMs - startedMs) / 1000);

  if (elapsedSec >= config.escalateAfterSeconds) {
    return {
      round: config.rounds[config.rounds.length - 1]?.round ?? 3,
      radiusKm: config.rounds[config.rounds.length - 1]?.radiusKm ?? 5,
      shouldEscalate: true,
      nextDispatchAt: null,
    };
  }

  let activeRound = config.rounds[0];
  let nextRound: (typeof config.rounds)[number] | undefined = config.rounds[1];

  for (let i = 0; i < config.rounds.length; i++) {
    if (elapsedSec >= config.rounds[i].delaySeconds) {
      activeRound = config.rounds[i];
      nextRound = config.rounds[i + 1];
    }
  }

  const nextDispatchAt = nextRound
    ? new Date(startedMs + nextRound.delaySeconds * 1000).toISOString()
    : new Date(startedMs + config.escalateAfterSeconds * 1000).toISOString();

  return {
    round: activeRound.round,
    radiusKm: activeRound.radiusKm,
    shouldEscalate: false,
    nextDispatchAt,
  };
}
