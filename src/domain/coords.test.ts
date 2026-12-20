import { describe, expect, it } from 'vitest';
import { parseCoordinates } from './coords';

const LC = { lat: 47.991081, lng: -81.851242 };

describe('parseCoordinates', () => {
  it.each([
    ['47.991081, -81.851242'],
    ['47.991081 -81.851242'],
    ['  47.991081,-81.851242  '],
    [`47°59'27.89"N 81°51'4.47"W`],
    [`47°59'27.89" N, 81°51'4.47" W`],
    ['47.991081° N, 81.851242° W'],
    ['N 47.991081, W 81.851242'],
    ['81.851242 W, 47.991081 N'],
    ['https://www.google.com/maps/@47.991081,-81.851242,17z'],
    ['https://maps.google.com/?q=47.991081,-81.851242'],
  ])('reads %s', (s) => {
    const p = parseCoordinates(s)!;
    expect(p).not.toBeNull();
    expect(p.lat).toBeCloseTo(LC.lat, 4);
    expect(p.lng).toBeCloseTo(LC.lng, 4);
  });
  it.each([[''], ['hello'], ['95, 10'], ['47.99']])('rejects %s', (s) => {
    expect(parseCoordinates(s)).toBeNull();
  });
});
