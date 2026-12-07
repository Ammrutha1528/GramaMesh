import { describe, expect, it } from "vitest";
import { computeDueRound, selectEligibleWorkers, type WorkerCandidate } from "@/lib/dispatch/matcher";

const NOW = Date.parse("2026-12-07T12:00:00.000Z");
const FRESH = "2026-12-07T11:55:00.000Z";
const STALE = "2026-12-07T11:30:00.000Z"; // 30 mins old (> 15m)

const VILLAGE_A = "11111111-1111-4111-8111-111111111111";
const VILLAGE_B = "22222222-2222-4222-8222-222222222222";
const CAT_ELEC = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CAT_PLUMB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("GeoSmart Matcher & Dispatch Rounds (T07, T09, T12)", () => {
  it("filters by village, approval, availability, capacity, skill, freshness, and accuracy", () => {
    const candidates: WorkerCandidate[] = [
      {
        workerId: "w-valid-near",
        villageId: VILLAGE_A,
        approval: "approved",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_ELEC],
        lat: 18.6165,
        lng: 79.3812,
        accuracyM: 25,
        capturedAt: FRESH,
      },
      {
        workerId: "w-stale",
        villageId: VILLAGE_A,
        approval: "approved",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_ELEC],
        lat: 18.6161,
        lng: 79.3812,
        accuracyM: 25,
        capturedAt: STALE,
      },
      {
        workerId: "w-poor-acc",
        villageId: VILLAGE_A,
        approval: "approved",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_ELEC],
        lat: 18.6161,
        lng: 79.3812,
        accuracyM: 750,
        capturedAt: FRESH,
      },
      {
        workerId: "w-cross-village",
        villageId: VILLAGE_B,
        approval: "approved",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_ELEC],
        lat: 18.6161,
        lng: 79.3812,
        accuracyM: 20,
        capturedAt: FRESH,
      },
      {
        workerId: "w-wrong-skill",
        villageId: VILLAGE_A,
        approval: "approved",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_PLUMB],
        lat: 18.6161,
        lng: 79.3812,
        accuracyM: 20,
        capturedAt: FRESH,
      },
      {
        workerId: "w-pending",
        villageId: VILLAGE_A,
        approval: "pending",
        availability: true,
        activeJobCount: 0,
        capacity: 1,
        skillCategoryIds: [CAT_ELEC],
        lat: 18.6161,
        lng: 79.3812,
        accuracyM: 20,
        capturedAt: FRESH,
      },
    ];

    const selected = selectEligibleWorkers({
      villageId: VILLAGE_A,
      categoryId: CAT_ELEC,
      serviceLat: 18.6161,
      serviceLng: 79.3812,
      radiusKm: 1,
      candidates,
      nowMs: NOW,
    });

    expect(selected).toHaveLength(1);
    expect(selected[0].workerId).toBe("w-valid-near");
  });

  it("computes rounds 1km -> 3km -> 5km -> ESCALATED", () => {
    expect(computeDueRound(new Date(NOW).toISOString(), NOW).radiusKm).toBe(1);
    expect(computeDueRound(new Date(NOW - 35_000).toISOString(), NOW).radiusKm).toBe(3);
    expect(computeDueRound(new Date(NOW - 65_000).toISOString(), NOW).radiusKm).toBe(5);
    expect(computeDueRound(new Date(NOW - 95_000).toISOString(), NOW).shouldEscalate).toBe(true);
  });
});
