import type { LatLng } from './types';

/**
 * Reads coordinates the way people copy them:
 * - Google Maps right-click: "47.991081, -81.851242"
 * - Degrees, minutes, seconds: 47°59'27.9"N 81°51'04.5"W
 * - Hemisphere letters: "47.991081 N, 81.851242 W" or "N47.99 W81.85"
 * - A Google Maps link: ".../@47.991081,-81.851242,17z" or "?q=47.99,-81.85"
 */
export function parseCoordinates(input: string): LatLng | null {
  const s = input.trim();
  if (!s) return null;

  const url = s.match(/[@=](-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (/maps|goo\.gl|https?:/i.test(s) && url) return valid(Number(url[1]), Number(url[2]));

  // Split into two halves on a comma, or on whitespace between the two coordinates.
  const norm = s
    .replace(/[′’']/g, "'")
    .replace(/[″”"]|''/g, '"')
    .replace(/º/g, '°')
    .toUpperCase();
  const parts = splitPair(norm);
  if (!parts) return null;
  const a = parseOne(parts[0]);
  const b = parseOne(parts[1]);
  if (!a || !b) return null;
  // Put latitude first when hemispheres say otherwise.
  let lat = a;
  let lng = b;
  if (a.axis === 'lng' || b.axis === 'lat') [lat, lng] = [b, a];
  return valid(lat.value, lng.value);
}

function splitPair(s: string): [string, string] | null {
  if (s.includes(',')) {
    const [x, ...rest] = s.split(',');
    return [x, rest.join(',')];
  }
  // "47°59'27.9"N 81°51'04.5"W" or "47.99 N 81.85 W" or "47.99 -81.85"
  const m = s.match(/^(.*?[NS])\s*(.*[EW].*)$/) ?? s.match(/^([NS].*?)\s+([EW].*)$/);
  if (m) return [m[1], m[2]];
  const nums = s.trim().split(/\s+/);
  if (nums.length === 2) return [nums[0], nums[1]];
  return null;
}

function parseOne(raw: string): { value: number; axis: 'lat' | 'lng' | '' } | null {
  let t = raw.trim();
  let sign = 1;
  let axis: 'lat' | 'lng' | '' = '';
  const hemi = t.match(/[NSEW]/);
  if (hemi) {
    const h = hemi[0];
    axis = h === 'N' || h === 'S' ? 'lat' : 'lng';
    if (h === 'S' || h === 'W') sign = -1;
    t = t.replace(/[NSEW]/g, '').trim();
  }
  const nums = t.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length > 3) return null;
  const [d, m = '0', sec = '0'] = nums;
  const deg = Number(d);
  if (deg < 0) sign = -sign;
  const value = sign * (Math.abs(deg) + Number(m) / 60 + Number(sec) / 3600);
  return Number.isFinite(value) ? { value, axis } : null;
}

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
