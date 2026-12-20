export const fmtNum = (n: number, digits = 1) =>
  Number.isFinite(n) ? n.toLocaleString('en-CA', { maximumFractionDigits: digits, minimumFractionDigits: 0 }) : '—';

export const fmtM = (m: number) => `${m >= 100 ? Math.round(m) : m.toFixed(1)} m`;

export const fmtLatLng = (p: { lat: number; lng: number }) =>
  `${Math.abs(p.lat).toFixed(6)}° ${p.lat >= 0 ? 'N' : 'S'}, ${Math.abs(p.lng).toFixed(6)}° ${p.lng >= 0 ? 'E' : 'W'}`;

export const fmtBearing = (b: number) => `${Math.round(b).toString().padStart(3, '0')}°`;

/** File-name-safe slug. */
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'site-plan';

export function download(name: string, data: BlobPart, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
