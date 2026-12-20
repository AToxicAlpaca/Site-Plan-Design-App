import type { ZoneKind } from '../domain/analysis';

/**
 * Zone line colours. Taken from the style guide's data palette (Okabe–Ito) and functional colours.
 * Each zone also has a text label on the map and in the legend, so colour is never the only cue.
 */
export const ZONE_STYLE: Record<ZoneKind, { color: string; dash: string; weight: number }> = {
  personnel: { color: '#f2a900', dash: '10 6', weight: 2.5 }, // status caution
  'range-safety': { color: '#f2a900', dash: '2 6', weight: 1.5 },
  'clear-zone': { color: '#d55e00', dash: '12 4 2 4', weight: 2.5 }, // data vermillion
  flammable: { color: '#cc79a7', dash: '6 4', weight: 2 }, // data reddish purple
  arming: { color: '#ffffff', dash: '4 4', weight: 1.5 },
  public: { color: '#56b4e9', dash: '14 6', weight: 2 }, // data sky blue
  'control-range': { color: '#009e73', dash: '3 6', weight: 1.5 }, // data bluish green
  'pyro-ignition': { color: '#f0e442', dash: '4 3', weight: 2 }, // data yellow
  'pyro-smoking': { color: '#f0e442', dash: '1 5', weight: 1.5 },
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

export const zoneLabelText = (kind: ZoneKind, r: number) =>
  `${ZONE_LABEL[kind].text} ${r >= 100 ? Math.round(r) : r.toFixed(1)} m`;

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
  'guy-wire': { color: '#ffffff', weight: 1.5 },
  'fill-line': { color: '#56b4e9', weight: 3 },
  'control-cable': { color: '#009e73', weight: 2, dash: '8 4' },
  'power-cable': { color: '#f0e442', weight: 2, dash: '8 4' },
  berm: { color: '#e69f00', weight: 6 },
  ditch: { color: '#8a8a8a', weight: 5, dash: '2 4' },
  trench: { color: '#a3a3a3', weight: 4, dash: '6 3' },
  wall: { color: '#ffffff', weight: 6 },
  'buried-cable': { color: '#009e73', weight: 2, dash: '2 4' },
  'vehicle-route': { color: '#d6d6d6', weight: 4, dash: '12 6' },
};

export const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const TILE_ATTRIBUTION =
  'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community';
export const TILE_MAX_ZOOM = 20;
