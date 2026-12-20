/**
 * Sand-table model for Launch Canada (R&R §5.9): STL scaled 1 inch to 0.2 mm (1:127).
 * Boxes for placed equipment, 1 mm ribbons for lines (guy wires at least 1 mm), on a 1 mm base.
 * Only the pad setup is modelled: elements within MODEL_RADIUS_M of the reference pad.
 */
import { anchorOf, referenceElement } from '../domain/analysis';
import { typeOf } from '../domain/catalog';
import { distance, footprint, toLocal } from '../domain/geo';
import type { SitePlan } from '../domain/types';

export const MODEL_SCALE = 0.2 / 25.4; // model mm per real mm
const MM_PER_M = 1000 * MODEL_SCALE; // model mm per real metre ≈ 7.874

/** Real heights in metres used to extrude each type. Towers are modelled lying down. */
const HEIGHT_M: Partial<Record<string, number>> = {
  'launch-tower': 0.6,
  'lc-launch-pad': 0.6,
  'test-stand': 1.5,
  'launch-trailer': 1.2,
  'blast-deflector': 1,
  'gse-panel': 1,
  generator: 0.8,
  'antenna-tower': 3,
  'oxidizer-cylinder': 1.5,
  'pressurant-cylinder': 1.5,
  'fuel-storage': 0.6,
  'pyro-storage': 0.4,
  'launch-control-point': 2.5,
  'work-tent': 2.5,
  'range-safety-post': 2,
  'vehicle-parking': 1.8,
};

type V = [number, number, number];
type Tri = [V, V, V];

function prism(base: { x: number; y: number }[], z0: number, z1: number): Tri[] {
  const tris: Tri[] = [];
  const n = base.length;
  const b = base.map((p) => [p.x, p.y, z0] as V);
  const t = base.map((p) => [p.x, p.y, z1] as V);
  for (let i = 1; i < n - 1; i++) {
    tris.push([b[0], b[i + 1], b[i]]);
    tris.push([t[0], t[i], t[i + 1]]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tris.push([b[i], b[j], t[j]]);
    tris.push([b[i], t[j], t[i]]);
  }
  return tris;
}

/** Make a convex quad counter-clockwise so normals point outward. */
function ccw(pts: { x: number; y: number }[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s < 0 ? [...pts].reverse() : pts;
}

/** Elements farther than this from the reference pad are left out (the control point, parking, etc.). */
export const MODEL_RADIUS_M = 30;

export function buildModel(plan: SitePlan, radiusM = MODEL_RADIUS_M): { tris: Tri[]; widthMm: number; depthMm: number; included: number; skipped: number } {
  const ref = referenceElement(plan);
  const origin = ref ? anchorOf(ref) : plan.origin;
  const loc = (p: { lat: number; lng: number }) => {
    const l = toLocal(origin, p);
    return { x: l.x * MM_PER_M, y: l.y * MM_PER_M };
  };
  const tris: Tri[] = [];
  const all: { x: number; y: number }[] = [];
  const base = 1;
  const near = plan.elements.filter((e) => distance(origin, anchorOf(e)) <= radiusM || e.id === ref?.id);
  for (const e of near) {
    const t = typeOf(e.type);
    if (t.geometry === 'point') {
      const pts = ccw(footprint(e.points[0], Math.max(e.width, 0.13), Math.max(e.length, 0.13), e.rotation).map(loc));
      all.push(...pts);
      const h = Math.max(1, (HEIGHT_M[e.type] ?? 0.5) * MM_PER_M);
      tris.push(...prism(pts, base, base + h));
    } else if (t.geometry === 'line') {
      const pts = e.points.map(loc);
      all.push(...pts);
      const w = 0.5; // half width: 1 mm ribbon
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / len) * w;
        const ny = ((b.x - a.x) / len) * w;
        const quad = ccw([
          { x: a.x + nx, y: a.y + ny },
          { x: b.x + nx, y: b.y + ny },
          { x: b.x - nx, y: b.y - ny },
          { x: a.x - nx, y: a.y - ny },
        ]);
        const h = t.traits.terrain ? Math.max(1, Number(e.params.sizeM || 0.5) * MM_PER_M) : 1;
        tris.push(...prism(quad, base, base + h));
      }
    } else {
      // Areas: a 0.4 mm raised outline is hard to print, so a thin plate marks them.
      const pts = e.points.map(loc);
      all.push(...pts);
      if (pts.length >= 3) {
        // Fan triangulation assumes the area is roughly convex.
        tris.push(...prism(ccw(pts), base, base + 0.4));
      }
    }
  }
  const pad = 5;
  const minX = Math.min(0, ...all.map((p) => p.x)) - pad;
  const maxX = Math.max(0, ...all.map((p) => p.x)) + pad;
  const minY = Math.min(0, ...all.map((p) => p.y)) - pad;
  const maxY = Math.max(0, ...all.map((p) => p.y)) + pad;
  tris.push(...prism([{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }], 0, base));
  return { tris, widthMm: maxX - minX, depthMm: maxY - minY, included: near.length, skipped: plan.elements.length - near.length };
}

export function toAsciiStl(name: string, tris: Tri[]): string {
  const lines = [`solid ${name}`];
  for (const [a, b, c] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    lines.push(`facet normal ${(n[0] / l).toFixed(5)} ${(n[1] / l).toFixed(5)} ${(n[2] / l).toFixed(5)}`);
    lines.push('outer loop');
    for (const p of [a, b, c]) lines.push(`vertex ${p[0].toFixed(3)} ${p[1].toFixed(3)} ${p[2].toFixed(3)}`);
    lines.push('endloop', 'endfacet');
  }
  lines.push(`endsolid ${name}`);
  return lines.join('\n');
}
