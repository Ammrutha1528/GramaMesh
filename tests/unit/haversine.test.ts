import { describe, expect, it } from "vitest";
import { haversineDistanceKm, isValidCoordinate } from "@/lib/dispatch/haversine";

describe("Haversine Geolocation (T05-T07)", () => {
  it("T05: returns 0 for identical coordinates", () => {
    expect(haversineDistanceKm(18.6161, 79.3812, 18.6161, 79.3812)).toBe(0);
  });

  it("T06: one degree of latitude is approximately 111.2 km", () => {
    const dist = haversineDistanceKm(18.0, 79.0, 19.0, 79.0);
    expect(dist).not.toBeNull();
    expect(dist!).toBeGreaterThan(111.0);
    expect(dist!).toBeLessThan(111.4);
  });

  it("T07: rejects out-of-bounds or non-finite coordinates", () => {
    expect(isValidCoordinate(91, 79)).toBe(false);
    expect(isValidCoordinate(-91, 79)).toBe(false);
    expect(isValidCoordinate(18, 181)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 79)).toBe(false);
    expect(haversineDistanceKm(95, 79, 18, 79)).toBeNull();
  });
});
