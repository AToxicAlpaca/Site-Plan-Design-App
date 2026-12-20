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
    name: 'Launch Canada: Advanced launch area',
    location: 'Southwest of Timmins, Ontario, on the lands of Mattagami First Nation',
    centre: { lat: 47 + 59 / 60 + 27.89 / 3600, lng: -(81 + 51 / 60 + 4.47 / 3600) },
    zoom: 17,
    source: 'https://www.launchcanada.org/visit',
    note: 'Centred on the published launch site coordinates. Confirm the Advanced pad position with Launch Canada and drag the plan to it.',
  },
];

export const siteById = (id: string) => SITES.find((s) => s.id === id) ?? SITES[0];
