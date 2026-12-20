import { describe, expect, it } from 'vitest';
import {
  clearZone,
  flammableClearRadius,
  personnelSafeDistance,
  publicDistance,
  brodeEnergyJ,
  CONTROL_RANGE_MIN_M,
} from './rules';
import { ftToM } from './geo';

describe('Tripoli safe distance table', () => {
  it('maps impulse to the table rows', () => {
    expect(personnelSafeDistance(1000, false)?.metres).toBe(30); // J
    expect(personnelSafeDistance(2000, false)?.metres).toBe(60); // K
    expect(personnelSafeDistance(9000, false)?.metres).toBe(150); // M
    expect(personnelSafeDistance(9000, true)?.metres).toBe(300); // M complex
    expect(personnelSafeDistance(30000, false)?.metres).toBe(460); // O
    expect(personnelSafeDistance(40960, false)?.designation).toBe('O');
    expect(personnelSafeDistance(40960.5, false)?.metres).toBe(610); // P
  });
  it('flags impulse beyond the table', () => {
    const d = personnelSafeDistance(1e6, false);
    expect(d?.beyondTable).toBe(true);
    expect(d?.metres).toBe(610);
  });
  it('returns nothing without impulse', () => {
    expect(personnelSafeDistance(0, false)).toBeUndefined();
  });
});

describe('flammable clear radius', () => {
  it('follows 13-14.2 and the sparky factor', () => {
    expect(flammableClearRadius(1000, false, false).metres).toBe(7.5);
    expect(flammableClearRadius(4000, false, false).metres).toBe(15);
    expect(flammableClearRadius(20000, true, false).metres).toBeCloseTo(28.5);
    expect(flammableClearRadius(50000, false, false).beyondTable).toBe(true);
  });
});

describe('site criteria', () => {
  it('uses the greater of 457 m and a quarter of apogee', () => {
    expect(publicDistance(1000)).toBe(457);
    expect(publicDistance(9000)).toBe(2250);
  });
  it('converts the 3000 ft control range', () => {
    expect(CONTROL_RANGE_MIN_M).toBeCloseTo(914.4);
  });
});

describe('FAA 437.53-1 clear zone', () => {
  it('reproduces the guide worked example (200 lb NEW → 263 ft and 927 ft)', () => {
    // 1000 lb propellant × 0.2 yield = 200 lb TNT
    const z = clearZone({
      gasVolumeL: 0,
      gaugeMPa: 0,
      gamma: 1.4,
      propellantKg: 1000 / 2.2046226,
      yieldFactor: 0.2,
      count: 1,
    });
    expect(z.tntLb).toBeCloseTo(200, 3);
    expect(z.overpressureM).toBeCloseTo(ftToM(263.1), 0);
    expect(z.fragmentMethod).toBe('HFD');
    expect(z.fragmentM).toBeCloseTo(ftToM(927), -1);
    expect(z.radiusM).toBe(z.fragmentM);
  });
  it('computes Brode energy for a nitrogen cylinder', () => {
    // 15.2 MPa, 49 L, γ 1.4 → 1.862 MJ
    expect(brodeEnergyJ(15.2, 49, 1.4)).toBeCloseTo(1.862e6, -3);
    const z = clearZone({ gasVolumeL: 49, gaugeMPa: 15.2, gamma: 1.4, propellantKg: 0, yieldFactor: 0, count: 1 });
    expect(z.tntKg).toBeCloseTo(0.445, 2);
    expect(z.fragmentMethod).toBe('missing');
    expect(z.overpressureM).toBeGreaterThan(13);
  });
  it('uses the team fragment distance below 100 lb', () => {
    const z = clearZone({ gasVolumeL: 49, gaugeMPa: 15.2, gamma: 1.4, propellantKg: 0, yieldFactor: 0, count: 2, fragmentM: 60 });
    expect(z.fragmentMethod).toBe('team');
    expect(z.radiusM).toBe(60);
  });
});
