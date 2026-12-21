/**
 * Background imagery the map can show. Each source has different dates and detail, and none of them
 * matches the ground today everywhere, so the user picks the one that best fits their area.
 *
 * Dates at the Launch Canada site were checked in December 2026:
 * - Esri World Imagery metadata service: WorldView-2, 7 November 2011, 0.5 m.
 * - Ontario Imagery Web Map Service source layer: Forest Resources Inventory T2 (2018–2027) aerial,
 *   cached to level 18 there. It shows unbroken forest where the 2025 Sentinel-2 mosaic shows the new
 *   roads and clearing, so it predates the site.
 * - EOX Sentinel-2 cloudless 2025: shows the roads and clearing, at 10 m.
 */

export type ImageryId = 'esri' | 'ontario' | 'sentinel' | 'google';

export interface ImagerySource {
  id: ImageryId;
  name: string;
  /** Short name for the map button. */
  short: string;
  /** Detail and date, one line. */
  detail: string;
  /** What it is good for, one or two sentences. */
  note: string;
  /** Tile URL template with {z}, {x} and {y}. Empty for Google, which needs a session first. */
  url: string;
  maxNativeZoom: number;
  attribution: string;
  attributionUrl?: string;
  /** Whether the image export may draw this imagery. Google's terms don't allow exporting its tiles. */
  exportable: boolean;
  /** [[south, west], [north, east]] where the source has imagery. */
  bounds?: [[number, number], [number, number]];
  needsKey?: boolean;
}

export const IMAGERY: ImagerySource[] = [
  {
    id: 'esri',
    name: 'Esri World Imagery',
    short: 'Esri',
    detail: 'Worldwide, about 0.5\u00a0m. At the Launch Canada site: November 2011.',
    note: 'Sharp, but often years old in rural Canada. New roads and clearings may be missing.',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 19,
    attribution: 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
    exportable: true,
  },
  {
    id: 'ontario',
    name: 'Ontario aerial photography',
    short: 'Ontario',
    detail: 'Ontario only, about 0.4\u00a0m. Year varies by area; around Timmins, 2018 or later.',
    note: 'Newer and sharper than Esri in most of northern Ontario. At the Launch Canada site it was flown before the clearing.',
    url: 'https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_Imagery/Ontario_Imagery_Web_Map_Service/MapServer/tile/{z}/{y}/{x}',
    // Level 19 exists only in some areas; at the Launch Canada site the cache stops at 18.
    maxNativeZoom: 18,
    attribution: 'Imagery: Ontario Ministry of Natural Resources, © King’s Printer for Ontario, Open Government Licence – Ontario',
    attributionUrl: 'https://www.ontario.ca/page/open-government-licence-ontario',
    exportable: true,
    bounds: [
      [41.6, -95.2],
      [56.9, -74.3],
    ],
  },
  {
    id: 'sentinel',
    name: 'Sentinel-2 2025',
    short: 'Sentinel 2025',
    detail: 'Worldwide, 10\u00a0m. Cloud-free summer 2025 mosaic.',
    note: 'The newest free imagery. Shows current roads and clearings, not equipment. Free for non-commercial use.',
    url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg',
    maxNativeZoom: 15,
    attribution: 'Sentinel-2 cloudless 2025 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025), CC BY-NC-SA 4.0',
    attributionUrl: 'https://cloudless.eox.at',
    exportable: true,
  },
  {
    id: 'google',
    name: 'Google satellite',
    short: 'Google',
    detail: 'Matches Google Maps. Needs your own Google Maps Platform API key.',
    note: 'Free for up to 100,000 map tiles a month, but Google requires a billing account on the key. Not included in image exports.',
    url: '',
    maxNativeZoom: 19,
    attribution: 'Google Maps',
    exportable: false,
    needsKey: true,
  },
];

export const DEFAULT_IMAGERY: ImageryId = 'esri';

export const imageryById = (id: string): ImagerySource => IMAGERY.find((s) => s.id === id) ?? IMAGERY[0];

/** What the map and the export need to draw a source once it is ready. */
export interface TileSpec {
  id: ImageryId;
  /** Changes whenever the layer has to be rebuilt (new source, session or zoom limit). */
  key: string;
  url: string;
  maxNativeZoom: number;
  attribution: string;
  attributionUrl?: string;
  exportable: boolean;
  bounds?: [[number, number], [number, number]];
}

export const tileUrl = (template: string, z: number, x: number, y: number) =>
  template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

export function specFor(source: ImagerySource): TileSpec | null {
  if (!source.url) return null;
  return {
    id: source.id,
    key: `${source.id}|${source.maxNativeZoom}`,
    url: source.url,
    maxNativeZoom: source.maxNativeZoom,
    attribution: source.attribution,
    attributionUrl: source.attributionUrl,
    exportable: source.exportable,
    bounds: source.bounds,
  };
}
