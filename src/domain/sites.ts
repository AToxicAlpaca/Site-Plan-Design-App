import type { LatLng } from './types';

export interface Site {
  id: string;
  name: string;
  location: string;
  centre: LatLng;
  zoom: number;
  source: string;
  note: string;
}

/**
 * Coordinates are the published launch site location from launchcanada.org/visit
 * (47°59′27.89″ N, 81°51′4.47″ W). The exact Advanced pad position is not published, so the
 * user can move the plan origin to the pad area they are assigned.
 */
export const SITES: Site[] = [
  {
    id: 'lc-advanced',
    name: 'Launch Canada launch site',
    location: 'Southwest of Timmins, Ontario, on the lands of Mattagami First Nation',
    centre: { lat: 47 + 59 / 60 + 27.89 / 3600, lng: -(81 + 51 / 60 + 4.47 / 3600) },
    zoom: 17,
    source: 'https://www.launchcanada.org/visit',
    note: 'This is the published launch site location. Set the origin to your own pad area with the coordinates from Google Maps.',
  },
];

export const siteById = (id: string) => SITES.find((s) => s.id === id);

/** The preset whose centre is the plan origin (within 5 m), if any. */
export function presetAt(origin: LatLng): Site | undefined {
  return SITES.find((s) => Math.abs(s.centre.lat - origin.lat) < 5e-5 && Math.abs(s.centre.lng - origin.lng) < 7e-5);
}

export function describeSite(origin: LatLng): { name: string; location: string; note: string } {
  const p = presetAt(origin);
  if (p) return { name: p.name, location: p.location, note: p.note };
  return {
    name: 'Team site',
    location: `Origin ${origin.lat.toFixed(6)}, ${origin.lng.toFixed(6)}`,
    note: 'Origin set from your coordinates.',
  };
}
