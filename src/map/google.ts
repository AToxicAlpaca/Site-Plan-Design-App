/**
 * Google satellite tiles through the Map Tiles API, with the user's own API key.
 * https://developers.google.com/maps/documentation/tile/satellite
 *
 * The key stays in this browser's local storage. It is never written into plan files or exports.
 */

const KEY_STORE = 'imagery:google-key';
const SESSION_STORE = 'imagery:google-session';
const API = 'https://tile.googleapis.com';

export interface GoogleSession {
  key: string;
  session: string;
  /** Seconds since the epoch. */
  expiry: number;
}

export const loadGoogleKey = () => localStorage.getItem(KEY_STORE) ?? '';

export function saveGoogleKey(key: string) {
  if (key) localStorage.setItem(KEY_STORE, key);
  else localStorage.removeItem(KEY_STORE);
  localStorage.removeItem(SESSION_STORE);
}

async function errorText(res: Response) {
  try {
    const body = await res.json();
    return body?.error?.message || `${res.status} ${res.statusText}`;
  } catch {
    return `${res.status} ${res.statusText}`;
  }
}

/** Reuses a stored session for this key until a day before it expires, otherwise starts a new one. */
export async function googleSession(key: string, signal?: AbortSignal): Promise<GoogleSession> {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_STORE) ?? 'null') as GoogleSession | null;
    if (s && s.key === key && s.expiry - 86400 > Date.now() / 1000) return s;
  } catch {
    // Ignore a damaged entry and start a new session.
  }
  const res = await fetch(`${API}/v1/createSession?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mapType: 'satellite', language: 'en-CA', region: 'CA' }),
    signal,
  });
  if (!res.ok) throw new Error(await errorText(res));
  const body = (await res.json()) as { session: string; expiry: string };
  const s: GoogleSession = { key, session: body.session, expiry: Number(body.expiry) };
  localStorage.setItem(SESSION_STORE, JSON.stringify(s));
  return s;
}

export const googleTileUrl = (s: GoogleSession) =>
  `${API}/v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(s.session)}&key=${encodeURIComponent(s.key)}`;

export interface Viewport {
  /** Copyright text Google requires on the map for this view. */
  copyright: string;
  /** Deepest zoom with imagery at the centre of the view, if Google said. */
  maxZoom: number | null;
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export async function googleViewport(s: GoogleSession, zoom: number, b: Bounds, signal?: AbortSignal): Promise<Viewport> {
  const q = new URLSearchParams({
    session: s.session,
    key: s.key,
    zoom: String(Math.round(zoom)),
    north: String(clamp(b.north, -89.9, 89.9)),
    south: String(clamp(b.south, -89.9, 89.9)),
    east: String(clamp(b.east, -179.9, 179.9)),
    west: String(clamp(b.west, -179.9, 179.9)),
  });
  const res = await fetch(`${API}/tile/v1/viewport?${q}`, { signal });
  if (!res.ok) throw new Error(await errorText(res));
  const body = (await res.json()) as {
    copyright?: string;
    maxZoomRects?: { maxZoom: number; north: number; south: number; east: number; west: number }[];
  };
  const lat = (b.north + b.south) / 2;
  const lng = (b.east + b.west) / 2;
  const here = (body.maxZoomRects ?? []).filter((r) => lat <= r.north && lat >= r.south && lng <= r.east && lng >= r.west);
  return {
    copyright: body.copyright ?? '',
    maxZoom: here.length ? Math.max(...here.map((r) => r.maxZoom)) : null,
  };
}
