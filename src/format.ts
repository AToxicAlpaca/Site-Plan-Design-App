/**
 * Numbers for display (WRITE-03, TYPE-05): no separator up to four digits, thin-space groups from
 * five, and a true minus sign.
 */
export const fmtNum = (n: number, digits = 1) => {
  if (!Number.isFinite(n)) return '—';
  const s = Math.abs(n).toLocaleString('en-CA', { maximumFractionDigits: digits, minimumFractionDigits: 0, useGrouping: false });
  const [int, frac] = s.split('.');
  const grouped = int.length >= 5 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009') : int;
  const sign = n < 0 && Number(s) !== 0 ? '\u2212' : '';
  return `${sign}${grouped}${frac ? `.${frac}` : ''}`;
};

export const fmtM = (m: number) => `${m >= 100 ? Math.round(m) : m.toFixed(1)}\u00a0m`;

export const fmtLatLng = (p: { lat: number; lng: number }) =>
  `${Math.abs(p.lat).toFixed(6)}° ${p.lat >= 0 ? 'N' : 'S'}, ${Math.abs(p.lng).toFixed(6)}° ${p.lng >= 0 ? 'E' : 'W'}`;

export const fmtBearing = (b: number) => `${Math.round(b).toString().padStart(3, '0')}°`;

/** Today's date as YYYY-MM-DD in the user's time zone (WRITE-06). */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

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
