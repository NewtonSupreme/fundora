// Small geometry helpers for moving a vehicle along a route of [lng, lat] points.

export type LngLat = [number, number];

const R = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in meters. */
export function distance(a: LngLat, b: LngLat) {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compass bearing from a to b, in degrees clockwise from north (0–360). */
export function bearing(a: LngLat, b: LngLat) {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Signed shortest turn from angle a to angle b, in degrees (-180, 180]. */
export function turn(a: number, b: number) {
  const d = (((b - a) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

export type Track = { path: LngLat[]; cum: number[]; length: number };

/** A route with the running distance at each point, for lookups by distance. */
export function track(path: LngLat[]): Track {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + distance(path[i - 1]!, path[i]!));
  return { path, cum, length: cum[cum.length - 1]! };
}

/** The point at a distance (meters) along the track, clamped to its ends. */
export function pointAt(t: Track, d: number): LngLat {
  const { path, cum } = t;
  if (d <= 0) return path[0]!;
  if (d >= t.length) return path[path.length - 1]!;
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const seg = cum[hi]! - cum[lo]!;
  const f = seg > 0 ? (d - cum[lo]!) / seg : 0;
  const a = path[lo]!;
  const b = path[hi]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Heading of the road around a distance, looking `ahead` meters forward. */
export function headingAt(t: Track, d: number, ahead: number) {
  const from = Math.min(d, t.length - Math.min(ahead, t.length) * 0.5);
  return bearing(pointAt(t, Math.max(0, from - 1)), pointAt(t, Math.min(t.length, from + ahead)));
}

/** [[west, south], [east, north]] of a path. */
export function bounds(path: LngLat[]): [LngLat, LngLat] {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const [x, y] of path) {
    w = Math.min(w, x);
    e = Math.max(e, x);
    s = Math.min(s, y);
    n = Math.max(n, y);
  }
  return [
    [w, s],
    [e, n],
  ];
}
