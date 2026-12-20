/**
 * Distance rules taken from the requirement documents. Every value here cites its source so that
 * the report can show where a number comes from. Edit these only from a newer revision of the source.
 */
import { ftToM } from './geo';

export const SOURCES = {
  tripoliTable: 'Tripoli USC 2.0 §13-17 Safe Distance Table',
  tripoliHalf: 'Tripoli USC 2.0 §13-15',
  tripoliFlammable: 'Tripoli USC 2.0 §13-14.2',
  tripoliSmoking: 'Tripoli USC 2.0 §13-14.1',
  tripoliLiquidClear: 'Tripoli USC 2.0 §7-13.2',
  tripoliLiquidPersons: 'Tripoli USC 2.0 §7-13.1',
  tripoliSiteCriteria: 'Tripoli USC 2.0 §13-16.1',
  dtegArming: 'LC DTEG R4 R2.3.2',
  dtegControlRange: 'LC DTEG R4 R11.2.3',
  dtegPyroIgnition: 'LC DTEG R4 R12.3.18',
  dtegExtinguisher: 'LC DTEG R4 R12.3.17',
  dtegClearZone: 'LC DTEG R4 R12.2.4 (FAA 437.53-1)',
  dtegBuddy: 'LC DTEG R4 R12.3.16',
  dtegEyes: 'LC DTEG R4 R12.3.11, R12.3.15',
  dtegHardhat: 'LC DTEG R4 R12.3.12',
  dtegEsd: 'LC DTEG R4 R12.3.10',
  dtegPropellantPpe: 'LC DTEG R4 R12.3.13, R12.3.14',
  dtegSafetyOfficer: 'LC DTEG R4 §12.1',
  supRedFlag: 'LC DTEG 2026 Supplement 5.1.4',
  supLeis: 'LC DTEG 2026 Supplement 5.1.2',
  supPennants: 'LC DTEG 2026 Supplement 5.1.1',
  supPoc: 'LC DTEG 2026 Supplement 5.2.2',
  rrSitePlan: 'LC R&R 2026 R3 §5.9',
} as const;

export interface ImpulseRow {
  designation: string;
  minNs: number;
  maxNs: number;
  singleM: number;
  complexM: number;
  singleFt: number;
  complexFt: number;
}

/**
 * Tripoli USC 2.0 §13-17. Model rocket row omitted: Launch Canada Advanced projects are high power.
 * Metre values are the ones printed in the table, not converted.
 */
export const SAFE_DISTANCE_TABLE: ImpulseRow[] = [
  { designation: 'A–G (Class 1 HP)', minNs: 0.01, maxNs: 160, singleFt: 100, singleM: 30, complexFt: 200, complexM: 60 },
  { designation: 'H–J', minNs: 160.01, maxNs: 1280, singleFt: 100, singleM: 30, complexFt: 200, complexM: 60 },
  { designation: 'K', minNs: 1280.01, maxNs: 2560, singleFt: 200, singleM: 60, complexFt: 300, complexM: 90 },
  { designation: 'L', minNs: 2560.01, maxNs: 5120, singleFt: 300, singleM: 90, complexFt: 500, complexM: 150 },
  { designation: 'M', minNs: 5120.01, maxNs: 10240, singleFt: 500, singleM: 150, complexFt: 1000, complexM: 300 },
  { designation: 'N', minNs: 10240.01, maxNs: 20480, singleFt: 1000, singleM: 300, complexFt: 1500, complexM: 460 },
  { designation: 'O', minNs: 20480.01, maxNs: 40960, singleFt: 1500, singleM: 460, complexFt: 2000, complexM: 610 },
  { designation: 'P–T', minNs: 40960.01, maxNs: 889600, singleFt: 2000, singleM: 610, complexFt: 2500, complexM: 760 },
];

export function impulseRow(totalImpulseNs: number): ImpulseRow | undefined {
  if (!(totalImpulseNs > 0)) return undefined;
  return SAFE_DISTANCE_TABLE.find((r) => totalImpulseNs <= r.maxNs);
}

export interface SafeDistance {
  metres: number;
  designation: string;
  /** True when impulse is above the table and the value is the last row (RSO must set it). */
  beyondTable: boolean;
}

/** Minimum distance for all persons from a launch or static fire, Tripoli §13-17. */
export function personnelSafeDistance(totalImpulseNs: number, complex: boolean): SafeDistance | undefined {
  if (!(totalImpulseNs > 0)) return undefined;
  const row = impulseRow(totalImpulseNs);
  if (row) return { metres: complex ? row.complexM : row.singleM, designation: row.designation, beyondTable: false };
  const last = SAFE_DISTANCE_TABLE[SAFE_DISTANCE_TABLE.length - 1];
  return { metres: complex ? last.complexM : last.singleM, designation: '> T', beyondTable: true };
}

/**
 * Radius around a pad to clear of flammable material, Tripoli §13-14.2, +50% for sparky motors.
 * Liquid motors also need a 15 m (50 ft) diameter circle cleared (§7-13.2), i.e. 7.5 m radius.
 */
export function flammableClearRadius(
  totalImpulseNs: number,
  sparky: boolean,
  liquid: boolean,
): { metres: number; beyondTable: boolean } {
  let r: number;
  let beyondTable = false;
  if (totalImpulseNs <= 1280) r = 7.5; // up to J
  else if (totalImpulseNs <= 2560) r = 11.5; // K
  else if (totalImpulseNs <= 5120) r = 15; // L
  else if (totalImpulseNs <= 40960) r = 19; // M–O
  else {
    r = 19;
    beyondTable = true; // table stops at O
  }
  if (sparky) r *= 1.5;
  if (liquid) r = Math.max(r, 7.5);
  return { metres: r, beyondTable };
}

/** Tripoli §13-16.1: launch site to any person or property not associated with the operation. */
export function publicDistance(maxAltitudeM: number): number {
  return Math.max((maxAltitudeM || 0) / 4, 457);
}

/** Tripoli §13-15: range safety personnel may be at half the table distance when the RSO allows. */
export const rangeSafetyDistance = (full: number) => full / 2;

/** DTEG R2.3.2: arm ignition only with all personnel at least 15 m (50 ft) from the vehicle. */
export const ARMING_DISTANCE_M = 15;

/** DTEG R11.2.3: team launch control minimum operational range 3000 ft; 3500 ft preferred. */
export const CONTROL_RANGE_MIN_M = ftToM(3000);
export const CONTROL_RANGE_PREFERRED_M = ftToM(3500);

/** DTEG R12.3.18: no sparks, smoking or ignition sources within 12 ft of pyrotechnics. */
export const PYRO_IGNITION_M = ftToM(12);
/** Tripoli §13-14.1: no smoking or vaping within 25 ft (8 m) of pyrotechnics or solid propellant. */
export const PYRO_SMOKING_M = ftToM(25);

/** Supplement 5.1.4: at most five arming personnel at the pad during Red Flag. */
export const RED_FLAG_MAX_CREW = 5;

// ---------------------------------------------------------------------------------------------
// FAA 437.53-1 safety clear zone (required by DTEG R12.2.4 for SRAD propulsion).

export const TNT_J_PER_KG = 4.184e6;
export const LB_PER_KG = 2.2046226;
/** Scaled distance for 1.0 psi overpressure: 45 ft/lb^(1/3) = 17.85 m/kg^(1/3). */
export const K_1PSI_FT = 45;

export const GAS_GAMMA: Record<string, number> = {
  nitrogen: 1.4,
  air: 1.4,
  helium: 1.66,
  oxygen: 1.4,
  'gaseous oxygen': 1.4,
  'liquid oxygen': 1.4,
  argon: 1.67,
  'nitrous oxide': 1.27,
  'carbon dioxide': 1.29,
};

/** Ratio of specific heats for the Brode equation; 1.4 when the gas is not in the table. */
export const gammaOf = (gas: unknown) => GAS_GAMMA[String(gas ?? '').toLowerCase()] ?? 1.4;

/** Brode stored energy of a gas volume, J. Gauge pressure in MPa, volume in litres. */
export function brodeEnergyJ(gaugeMPa: number, volumeL: number, gamma: number): number {
  if (!(gaugeMPa > 0) || !(volumeL > 0) || !(gamma > 1)) return 0;
  return (gaugeMPa * 1e6 * (volumeL / 1000)) / (gamma - 1);
}

export interface ClearZoneInput {
  /** Gas volume at pressure, litres (for liquefied gases, ullage plus vapour). */
  gasVolumeL: number;
  gaugeMPa: number;
  gamma: number;
  /** Propellant mass that could take part in an explosion, kg. */
  propellantKg: number;
  /** Explosive yield factor for propellant (FAA guide uses ≥ 0.2 for LOX/RP-1). */
  yieldFactor: number;
  count: number;
  /** Fragment distance from the team's own analysis, m (used when NEW < 100 lb). */
  fragmentM?: number;
}

export interface ClearZone {
  tntKg: number;
  tntLb: number;
  overpressureM: number;
  fragmentM: number | undefined;
  fragmentMethod: 'HFD' | 'team' | 'missing';
  radiusM: number;
}

export function clearZone(i: ClearZoneInput): ClearZone {
  const n = Math.max(1, i.count || 1);
  const pressureTnt = brodeEnergyJ(i.gaugeMPa, i.gasVolumeL, i.gamma) / TNT_J_PER_KG;
  const propTnt = Math.max(0, i.propellantKg || 0) * Math.max(0, i.yieldFactor || 0);
  const tntKg = (pressureTnt + propTnt) * n;
  const tntLb = tntKg * LB_PER_KG;
  const overpressureM = tntLb > 0 ? ftToM(K_1PSI_FT * Math.cbrt(tntLb)) : 0;
  let fragmentM: number | undefined;
  let fragmentMethod: ClearZone['fragmentMethod'];
  if (tntLb >= 100) {
    fragmentM = ftToM(-1133.9 + 389 * Math.log(tntLb));
    fragmentMethod = 'HFD';
  } else if (i.fragmentM && i.fragmentM > 0) {
    fragmentM = i.fragmentM;
    fragmentMethod = 'team';
  } else {
    fragmentMethod = 'missing';
  }
  if (fragmentMethod === 'HFD' && i.fragmentM && i.fragmentM > (fragmentM ?? 0)) {
    fragmentM = i.fragmentM;
    fragmentMethod = 'team';
  }
  return {
    tntKg,
    tntLb,
    overpressureM,
    fragmentM,
    fragmentMethod,
    radiusM: Math.max(overpressureM, fragmentM ?? 0),
  };
}
