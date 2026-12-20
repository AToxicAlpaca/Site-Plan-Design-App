import { analyze, anchorOf, dimensions, outline, referenceElement } from '../domain/analysis';
import { typeOf } from '../domain/catalog';
import { inventory } from '../domain/equipment';
import { destination } from '../domain/geo';
import type { SitePlan } from '../domain/types';

const ring = (pts: { lat: number; lng: number }[]) => {
  const r = pts.map((p) => [p.lng, p.lat]);
  return [...r, r[0]];
};

/** GeoJSON FeatureCollection of elements and hazard zones (zones as 72-sided polygons). */
export function toGeoJSON(plan: SitePlan) {
  const a = analyze(plan);
  const features: unknown[] = [];
  for (const e of plan.elements) {
    const t = typeOf(e.type);
    const geometry =
      t.geometry === 'line'
        ? { type: 'LineString', coordinates: e.points.map((p) => [p.lng, p.lat]) }
        : { type: 'Polygon', coordinates: [ring(outline(e))] };
    features.push({
      type: 'Feature',
      geometry,
      properties: { kind: 'element', id: e.id, type: e.type, typeName: t.name, label: e.label, quantity: e.quantity, width_m: e.width, length_m: e.length, rotation_deg: e.rotation, notes: e.notes, ...e.params },
    });
    if (t.geometry === 'point') {
      const c = anchorOf(e);
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [c.lng, c.lat] }, properties: { kind: 'element-centre', id: e.id, label: e.label } });
    }
  }
  for (const z of a.zones) {
    const pts = Array.from({ length: 72 }, (_, i) => destination(z.centre, i * 5, z.radiusM));
    features.push({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [ring(pts)] },
      properties: { kind: 'zone', zone: z.kind, label: z.label, radius_m: Number(z.radiusM.toFixed(2)), source: z.source, detail: z.detail ?? '', elementId: z.elementId },
    });
  }
  return { type: 'FeatureCollection', name: plan.name, features };
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

/** Inventory with each item's distance and bearing from the reference pad. */
export function inventoryCsv(plan: SitePlan): string {
  const dims = new Map(dimensions(plan).map((d) => [d.elementId, d]));
  const ref = referenceElement(plan);
  const rows: unknown[][] = [['Category', 'Item', 'Label', 'Quantity', 'Amount', `Distance from ${ref?.label ?? 'pad'} (m)`, 'Bearing (deg true)']];
  for (const r of inventory(plan)) {
    const d = dims.get(r.elementId);
    rows.push([r.category, r.item, r.label, r.quantity, r.amount, d ? d.distanceM.toFixed(1) : r.elementId === ref?.id ? '0' : '', d ? d.bearingDeg.toFixed(0) : '']);
  }
  return csv(rows);
}

/** Every element with its dimensions relative to the reference pad. */
export function elementsCsv(plan: SitePlan): string {
  const dims = new Map(dimensions(plan).map((d) => [d.elementId, d]));
  const rows: unknown[][] = [['Label', 'Type', 'Quantity', 'Distance from pad (m)', 'Bearing (deg true)', 'Latitude', 'Longitude', 'Width (m)', 'Length (m)', 'Rotation (deg)', 'Notes']];
  for (const e of plan.elements) {
    const d = dims.get(e.id);
    const c = anchorOf(e);
    rows.push([e.label, typeOf(e.type).name, e.quantity, d ? d.distanceM.toFixed(1) : '0', d ? d.bearingDeg.toFixed(0) : '', c.lat.toFixed(7), c.lng.toFixed(7), e.width, e.length, e.rotation, e.notes]);
  }
  return csv(rows);
}
