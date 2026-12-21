import { describe, expect, it } from 'vitest';
import { fitImage, type TiePoint } from './overlay';

// A 1000 × 800 screenshot of a zoom-18 web map whose top-left pixel is at world pixel (X0, Y0).
const WORLD = 256 * 2 ** 18;
const X0 = 71469 * 256 - 300;
const Y0 = 91134 * 256 - 250;
const toLatLng = (px: number, py: number) => ({
  lng: (px / WORLD) * 360 - 180,
  lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / WORLD))) * 180) / Math.PI,
});
const tie = (u: number, v: number): TiePoint => ({ u, v, at: toLatLng(X0 + u, Y0 + v) });

describe('lining up your own image', () => {
  it('places a north-up web map screenshot exactly from two points', () => {
    const r = fitImage(1000, 800, tie(120, 90), tie(870, 710));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const nw = toLatLng(X0, Y0);
    const se = toLatLng(X0 + 1000, Y0 + 800);
    const [[south, west], [north, east]] = r.fit.bounds;
    expect(north).toBeCloseTo(nw.lat, 9);
    expect(west).toBeCloseTo(nw.lng, 9);
    expect(south).toBeCloseTo(se.lat, 9);
    expect(east).toBeCloseTo(se.lng, 9);
    // Zoom 18 at 48° N is about 0.40 m per pixel.
    expect(r.fit.mPerPxX).toBeCloseTo(0.4, 1);
    expect(r.fit.widthM).toBeGreaterThan(390);
    expect(r.fit.widthM).toBeLessThan(410);
    expect(r.warning).toBeUndefined();
  });

  it('works with the points in either order', () => {
    const r = fitImage(1000, 800, tie(870, 710), tie(120, 90));
    expect(r.ok).toBe(true);
  });

  it('asks for points farther apart', () => {
    const r = fitImage(1000, 800, tie(400, 300), tie(450, 600));
    expect(r).toEqual({ ok: false, error: expect.stringContaining('far apart') });
  });

  it('refuses coordinates that would flip the image', () => {
    const a = tie(120, 90);
    const b = tie(870, 710);
    const r = fitImage(1000, 800, { ...a, at: b.at }, { ...b, at: a.at });
    expect(r.ok).toBe(false);
  });

  it('warns when the two scales disagree', () => {
    const b = tie(870, 710);
    const r = fitImage(1000, 800, tie(120, 90), { ...b, at: { lat: b.at.lat, lng: b.at.lng + (b.at.lng - tie(120, 90).at.lng) * 0.3 } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warning).toMatch(/stretched/);
  });
});
