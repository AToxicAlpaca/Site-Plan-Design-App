import type { ZoneKind } from '../domain/analysis';
import { C } from '../styles/palette';

/**
 * Zone line colours, from the style guide's categorical data palette (Okabe–Ito, DATA-02), so status
 * colours keep their meaning for checks (APP-01). Vermillion is allowed because the app uses no brand red.
 * Each zone also has a line pattern and a text label, so colour is never the only cue (COL-07).
 */
export const ZONE_STYLE: Record<ZoneKind, { color: string; dash: string; weight: number }> = {
  personnel: { color: C.data2Orange, dash: '10 6', weight: 2.5 },
  'range-safety': { color: C.data2Orange, dash: '2 6', weight: 1.5 },
  'clear-zone': { color: C.dataVermillion, dash: '12 4 2 4', weight: 2.5 },
  flammable: { color: C.data4ReddishPurple, dash: '6 4', weight: 2 },
  arming: { color: C.neutral0, dash: '4 4', weight: 1.5 },
  public: { color: C.data1SkyBlue, dash: '14 6', weight: 2 },
  'control-range': { color: C.data3BluishGreen, dash: '3 6', weight: 1.5 },
  'pyro-ignition': { color: C.data6Yellow, dash: '4 3', weight: 2 },
  'pyro-smoking': { color: C.data6Yellow, dash: '1 5', weight: 1.5 },
};

/** Short map label and the bearing (degrees) where it sits on the circle, so concentric labels don't collide. */
export const ZONE_LABEL: Record<ZoneKind, { text: string; at: number }> = {
  personnel: { text: 'Personnel', at: 0 },
  'range-safety': { text: 'Range safety ½', at: 35 },
  'clear-zone': { text: 'Clear zone', at: 325 },
  flammable: { text: 'Flammable clear', at: 90 },
  arming: { text: 'Arming', at: 180 },
  public: { text: 'Public', at: 0 },
  'control-range': { text: 'Control range', at: 0 },
  'pyro-ignition': { text: 'No ignition', at: 145 },
  'pyro-smoking': { text: 'No smoking', at: 215 },
};

/** Zone distance for labels: whole metres from 100 m, one decimal below. */
export const zoneDistance = (r: number) => `${r >= 100 ? Math.round(r) : r.toFixed(1)}\u00a0m`;

export const DEFAULT_VISIBLE_ZONES: ZoneKind[] = [
  'personnel',
  'range-safety',
  'clear-zone',
  'flammable',
  'arming',
  'pyro-ignition',
  'pyro-smoking',
];

export const LINE_STYLE: Record<string, { color: string; dash?: string; weight: number }> = {
  'guy-wire': { color: C.neutral0, weight: 1.5 },
  'fill-line': { color: C.data1SkyBlue, weight: 3 },
  'control-cable': { color: C.data3BluishGreen, weight: 2, dash: '8 4' },
  'power-cable': { color: C.data6Yellow, weight: 2, dash: '8 4' },
  berm: { color: C.data2Orange, weight: 6 },
  ditch: { color: C.neutral400, weight: 5, dash: '2 4' },
  trench: { color: C.neutral300, weight: 4, dash: '6 3' },
  wall: { color: C.neutral0, weight: 6 },
  'buried-cable': { color: C.data3BluishGreen, weight: 2, dash: '2 4' },
  'vehicle-route': { color: C.neutral200, weight: 4, dash: '12 6' },
};

/** Deepest map zoom. Beyond each source's own deepest level, its tiles are enlarged. */
export const TILE_MAX_ZOOM = 20;
