import { distance } from '../domain/geo';
import type { LatLng } from '../domain/types';

/**
 * The team's own image laid over the map: a screenshot of Google Maps or Google Earth in satellite
 * view, a drone photo, or a site map from Launch Canada. It is lined up with two points the user
 * marks on the image and gives coordinates for, which fixes position and scale for a north-up image.
 */

/** A point marked on the image (pixels from its top-left corner) and where it is on the ground. */
export interface TiePoint {
  u: number;
  v: number;
  at: LatLng;
}

export interface OverlayImage {
  name: string;
  blob: Blob;
  width: number;
  height: number;
  a: TiePoint;
  b: TiePoint;
  credit: string;
  opacity: number;
  visible: boolean;
}

/** [[south, west], [north, east]] */
export type Bounds = [[number, number], [number, number]];

// Web Mercator in units of the whole world (0..1), so a north-up web map screenshot is a straight scale.
const mercX = (lng: number) => (lng + 180) / 360;
const mercY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};
const lngOf = (x: number) => x * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

export interface Fit {
  bounds: Bounds;
  /** Ground size of the whole image, metres. */
  widthM: number;
  heightM: number;
  /** Metres per image pixel across and down. */
  mPerPxX: number;
  mPerPxY: number;
}

export type FitResult = { ok: true; fit: Fit; warning?: string } | { ok: false; error: string };

/** Works out where the image sits from its two tie points. */
export function fitImage(width: number, height: number, a: TiePoint, b: TiePoint): FitResult {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  if (Math.abs(du) < width * 0.15 || Math.abs(dv) < height * 0.15)
    return { ok: false, error: 'Pick two points far apart, one toward each opposite corner of the image.' };
  const sx = (mercX(b.at.lng) - mercX(a.at.lng)) / du;
  const sy = (mercY(b.at.lat) - mercY(a.at.lat)) / dv;
  if (!(sx > 0) || !(sy > 0))
    return {
      ok: false,
      error: 'The coordinates point the wrong way for a north-up image. Check that each point’s coordinates belong to that point.',
    };
  const x0 = mercX(a.at.lng) - a.u * sx;
  const y0 = mercY(a.at.lat) - a.v * sy;
  const west = lngOf(x0);
  const east = lngOf(x0 + width * sx);
  const north = latOf(y0);
  const south = latOf(y0 + height * sy);
  const midLat = (north + south) / 2;
  const midLng = (east + west) / 2;
  const widthM = distance({ lat: midLat, lng: west }, { lat: midLat, lng: east });
  const heightM = distance({ lat: north, lng: midLng }, { lat: south, lng: midLng });
  const fit: Fit = {
    bounds: [
      [south, west],
      [north, east],
    ],
    widthM,
    heightM,
    mPerPxX: widthM / width,
    mPerPxY: heightM / height,
  };
  // A map screenshot has square pixels, so the two scales should agree.
  const ratio = fit.mPerPxX / fit.mPerPxY;
  if (ratio > 1.1 || ratio < 1 / 1.1)
    return {
      ok: true,
      fit,
      warning: `The image comes out ${Math.round(Math.abs(ratio - 1) * 100)}% stretched one way. Check the coordinates, and that the image is north-up and not tilted.`,
    };
  return { ok: true, fit };
}
