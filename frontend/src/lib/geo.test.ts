import { describe, expect, it } from "vitest";

import { bearing, bounds, distance, headingAt, type LngLat, pointAt, track, turn } from "./geo";
import { ROUTES } from "./routes";

describe("geo", () => {
  it("measures distances and bearings on the ground", () => {
    // One degree of latitude is about 111 km.
    expect(distance([0, 0], [0, 1]) / 1000).toBeCloseTo(111.2, 0);
    expect(bearing([0, 0], [0, 1])).toBeCloseTo(0, 5);
    expect(bearing([0, 0], [1, 0])).toBeCloseTo(90, 5);
    expect(bearing([0, 0], [0, -1])).toBeCloseTo(180, 5);
    expect(bearing([0, 0], [-1, 0])).toBeCloseTo(270, 5);
  });

  it("takes the shortest turn between two headings", () => {
    expect(turn(350, 10)).toBe(20);
    expect(turn(10, 350)).toBe(-20);
    expect(turn(0, 180)).toBe(180);
    expect(turn(90, 90)).toBe(0);
  });

  it("walks a path by distance", () => {
    const path: LngLat[] = [
      [0, 0],
      [0, 0.01],
      [0.01, 0.01],
    ];
    const t = track(path);
    const leg = distance(path[0]!, path[1]!);
    expect(t.length).toBeCloseTo(leg + distance(path[1]!, path[2]!), 6);
    expect(pointAt(t, -5)).toEqual(path[0]);
    expect(pointAt(t, t.length + 5)).toEqual(path[2]);
    const half = pointAt(t, leg / 2);
    expect(half[0]).toBeCloseTo(0, 9);
    expect(half[1]).toBeCloseTo(0.005, 6);
    expect(headingAt(t, leg / 2, 10)).toBeCloseTo(0, 3);
    expect(headingAt(t, leg + 100, 10)).toBeCloseTo(90, 1);
    expect(bounds(path)).toEqual([
      [0, 0],
      [0.01, 0.01],
    ]);
  });

  it("ships real routes whose length matches their stated km", () => {
    for (const r of Object.values(ROUTES)) {
      const km = track(r.path as LngLat[]).length / 1000;
      // Simplified geometry runs a little shorter than the routed one.
      expect(km).toBeGreaterThan(r.km * 0.9);
      expect(km).toBeLessThanOrEqual(r.km * 1.01);
      for (const [lng, lat] of r.path) {
        expect(lng).toBeGreaterThan(-69);
        expect(lng).toBeLessThan(-66.5);
        expect(lat).toBeGreaterThan(10);
        expect(lat).toBeLessThan(10.7);
      }
    }
    expect(ROUTES.camion.km).toBeGreaterThan(150);
    expect(ROUTES.moto.km).toBeLessThan(ROUTES.carro.km);
  });
});
