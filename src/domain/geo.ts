import type { LatLng } from './types';

const R = 6371008.8; // mean Earth radius, m
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres. */
export function distance(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from true north, 0–360. */
export function bearing(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Point reached by travelling `dist` metres on bearing `brg` degrees from `from`. */
export function destination(from: LatLng, brg: number, dist: number): LatLng {
  const δ = dist / R;
  const θ = toRad(brg);
  const φ1 = toRad(from.lat);
  const λ1 = toRad(from.lng);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 =
    λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: toDeg(φ2), lng: ((toDeg(λ2) + 540) % 360) - 180 };
}

/** Local east/north offset in metres of p from origin (equirectangular; fine over a few km). */
export function toLocal(origin: LatLng, p: LatLng): { x: number; y: number } {
  const x = toRad(p.lng - origin.lng) * R * Math.cos(toRad(origin.lat));
  const y = toRad(p.lat - origin.lat) * R;
  return { x, y };
}

export function fromLocal(origin: LatLng, x: number, y: number): LatLng {
  return {
    lat: origin.lat + toDeg(y / R),
    lng: origin.lng + toDeg(x / (R * Math.cos(toRad(origin.lat)))),
  };
}

/** Corners of a rectangle centred on `c`, `width` across and `length` along `rotation`. */
export function footprint(c: LatLng, width: number, length: number, rotation: number): LatLng[] {
  const θ = toRad(rotation);
  const hw = width / 2;
  const hl = length / 2;
  // Local axes: "along" points to rotation bearing, "across" 90° clockwise of it.
  const along = { x: Math.sin(θ), y: Math.cos(θ) };
  const across = { x: Math.cos(θ), y: -Math.sin(θ) };
  const corner = (a: number, b: number) =>
    fromLocal(c, along.x * a + across.x * b, along.y * a + across.y * b);
  return [corner(hl, -hw), corner(hl, hw), corner(-hl, hw), corner(-hl, -hw)];
}

/** Shortest distance in metres from point p to segment ab. */
export function distanceToSegment(p: LatLng, a: LatLng, b: LatLng): number {
  const A = toLocal(p, a);
  const B = toLocal(p, b);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : -(A.x * dx + A.y * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(A.x + t * dx, A.y + t * dy);
}

/** Point-in-polygon test (local plane). */
export function pointInPolygon(p: LatLng, poly: LatLng[]): boolean {
  let inside = false;
  const pts = poly.map((q) => toLocal(p, q));
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > 0 !== b.y > 0 && 0 < ((b.x - a.x) * (0 - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Polyline length in metres. */
export function pathLength(points: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

/** Polygon area in square metres (local plane, shoelace). */
export function polygonArea(points: LatLng[]): number {
  if (points.length < 3) return 0;
  const o = points[0];
  const pts = points.map((p) => toLocal(o, p));
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export const centroid = (points: LatLng[]): LatLng => ({
  lat: points.reduce((s, p) => s + p.lat, 0) / points.length,
  lng: points.reduce((s, p) => s + p.lng, 0) / points.length,
});

export const M_PER_FT = 0.3048;
export const ftToM = (ft: number) => ft * M_PER_FT;
export const mToFt = (m: number) => m / M_PER_FT;

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = (brg: number) => COMPASS[Math.round(brg / 22.5) % 16];
