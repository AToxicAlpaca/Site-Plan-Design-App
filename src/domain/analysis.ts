/**
 * Turns a site plan into hazard zones and checks. Pure functions: the UI, the report and the tests
 * all use the same results.
 */
import { typeOf } from './catalog';
import { bearing, centroid, distance, distanceToSegment, footprint, pointInPolygon } from './geo';
import { requiredPpe, ppeName, PHASES } from './personnel';
import {
  ARMING_DISTANCE_M,
  CONTROL_RANGE_MIN_M,
  GAS_GAMMA,
  PYRO_IGNITION_M,
  PYRO_SMOKING_M,
  RED_FLAG_MAX_CREW,
  SOURCES,
  clearZone,
  flammableClearRadius,
  personnelSafeDistance,
  publicDistance,
  rangeSafetyDistance,
  type ClearZone,
} from './rules';
import type { Check, LatLng, SiteElement, SitePlan } from './types';

export type ZoneKind =
  | 'personnel'
  | 'range-safety'
  | 'flammable'
  | 'arming'
  | 'public'
  | 'control-range'
  | 'clear-zone'
  | 'pyro-ignition'
  | 'pyro-smoking';

export interface Zone {
  id: string;
  elementId: string;
  kind: ZoneKind;
  centre: LatLng;
  radiusM: number;
  label: string;
  source: string;
  /** Extra numbers for the report. */
  detail?: string;
}

export const ZONE_NAMES: Record<ZoneKind, string> = {
  personnel: 'Personnel safe distance',
  'range-safety': 'Range safety personnel (half distance)',
  flammable: 'Flammable clear radius',
  arming: 'Arming distance',
  public: 'Public and property distance',
  'control-range': 'Team launch control minimum range',
  'clear-zone': 'Overpressure and fragment clear zone',
  'pyro-ignition': 'No ignition sources',
  'pyro-smoking': 'No smoking',
};

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);

export const anchorOf = (el: SiteElement): LatLng =>
  el.points.length === 1 ? el.points[0] : centroid(el.points);

/** Outline used for distance tests: footprint for points, the path for lines, polygon for areas. */
export function outline(el: SiteElement): LatLng[] {
  const g = typeOf(el.type).geometry;
  if (g === 'point') return footprint(el.points[0], el.width, el.length, el.rotation);
  return el.points;
}

/** Shortest distance from a point to an element (0 if inside its footprint or area). */
export function distanceToElement(p: LatLng, el: SiteElement): number {
  const g = typeOf(el.type).geometry;
  const pts = outline(el);
  if (pts.length === 1) return distance(p, pts[0]);
  const closed = g !== 'line';
  if (closed && pts.length >= 3 && pointInPolygon(p, pts)) return 0;
  let best = Infinity;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) best = Math.min(best, distanceToSegment(p, pts[i], pts[(i + 1) % pts.length]));
  return best;
}

export function launchClearZone(el: SiteElement): ClearZone | undefined {
  const p = el.params;
  const vol = num(p.tankVolumeL);
  const mpa = num(p.tankMPa);
  const prop = num(p.propellantKg);
  if (!(vol > 0 && mpa > 0) && !(prop > 0 && num(p.yieldFactor) > 0)) return undefined;
  return clearZone({
    gasVolumeL: vol,
    gaugeMPa: mpa,
    gamma: GAS_GAMMA[String(p.gas)] ?? 1.4,
    propellantKg: prop,
    yieldFactor: num(p.yieldFactor),
    count: 1,
    fragmentM: num(p.fragmentM) || undefined,
  });
}

export function vesselClearZone(el: SiteElement): ClearZone | undefined {
  const p = el.params;
  const vol = num(p.volumeL);
  const mpa = num(p.pressureMPa);
  if (!(vol > 0 && mpa > 0)) return undefined;
  return clearZone({
    gasVolumeL: vol,
    gaugeMPa: mpa,
    gamma: GAS_GAMMA[String(p.gas)] ?? 1.4,
    propellantKg: num(p.contentsKg),
    yieldFactor: num(p.yieldFactor),
    count: el.quantity,
    fragmentM: num(p.fragmentM) || undefined,
  });
}

const fmtM = (m: number) => `${m >= 100 ? Math.round(m) : m.toFixed(1)} m`;
const fmtLb = (z: ClearZone) => `${z.tntKg.toFixed(2)} kg TNT (${z.tntLb.toFixed(1)} lb)`;

export function zonesFor(el: SiteElement): Zone[] {
  const type = typeOf(el.type);
  const c = anchorOf(el);
  const zones: Zone[] = [];
  const add = (kind: ZoneKind, radiusM: number, source: string, detail?: string) =>
    zones.push({ id: `${el.id}:${kind}`, elementId: el.id, kind, centre: c, radiusM, label: ZONE_NAMES[kind], source, detail });

  if (type.traits.launchSource) {
    const p = el.params;
    const impulse = num(p.impulseNs);
    const sd = personnelSafeDistance(impulse, Boolean(p.complex));
    if (sd) {
      add('personnel', sd.metres, SOURCES.tripoliTable, `${sd.designation}, ${p.complex ? 'complex' : 'single motor'}`);
      add('range-safety', rangeSafetyDistance(sd.metres), SOURCES.tripoliHalf);
      const fl = flammableClearRadius(impulse, Boolean(p.sparky), p.propulsion === 'liquid');
      add('flammable', fl.metres, p.propulsion === 'liquid' ? `${SOURCES.tripoliFlammable}; ${SOURCES.tripoliLiquidClear}` : SOURCES.tripoliFlammable);
    }
    add('arming', ARMING_DISTANCE_M, SOURCES.dtegArming);
    if (num(p.altitudeM) > 0) add('public', publicDistance(num(p.altitudeM)), SOURCES.tripoliSiteCriteria);
    if (p.teamControl) add('control-range', CONTROL_RANGE_MIN_M, SOURCES.dtegControlRange);
    const cz = launchClearZone(el);
    if (cz) add('clear-zone', cz.radiusM, SOURCES.dtegClearZone, fmtLb(cz));
  }
  if (type.traits.pressureVessel) {
    const cz = vesselClearZone(el);
    if (cz) add('clear-zone', cz.radiusM, SOURCES.dtegClearZone, fmtLb(cz));
  }
  if (type.traits.pyro) {
    add('pyro-ignition', PYRO_IGNITION_M, SOURCES.dtegPyroIgnition);
    add('pyro-smoking', PYRO_SMOKING_M, SOURCES.tripoliSmoking);
  }
  return zones;
}

export function referenceElement(plan: SitePlan): SiteElement | undefined {
  return (
    plan.elements.find((e) => e.id === plan.referenceId) ??
    plan.elements.find((e) => typeOf(e.type).traits.launchSource)
  );
}

export interface Dimension {
  elementId: string;
  distanceM: number;
  bearingDeg: number;
}

/** Distance and bearing of every element from the reference pad (R&R §5.9). */
export function dimensions(plan: SitePlan): Dimension[] {
  const ref = referenceElement(plan);
  if (!ref) return [];
  const r = anchorOf(ref);
  return plan.elements
    .filter((e) => e.id !== ref.id)
    .map((e) => ({ elementId: e.id, distanceM: distance(r, anchorOf(e)), bearingDeg: bearing(r, anchorOf(e)) }));
}

export interface Analysis {
  zones: Zone[];
  checks: Check[];
  counts: Record<'warning' | 'caution' | 'info', number>;
}

export function analyze(plan: SitePlan): Analysis {
  const checks: Check[] = [];
  const zones = plan.elements.flatMap(zonesFor);
  const byId = new Map(plan.elements.map((e) => [e.id, e]));
  const name = (e: SiteElement) => e.label || typeOf(e.type).name;
  const push = (c: Omit<Check, 'id'>) => checks.push({ ...c, id: `${checks.length}` });

  const occupied = plan.elements.filter((e) => typeOf(e.type).traits.occupied);
  const flammable = plan.elements.filter((e) => typeOf(e.type).traits.flammable);
  const ignition = plan.elements.filter((e) => typeOf(e.type).traits.ignition);
  const launch = plan.elements.filter((e) => typeOf(e.type).traits.launchSource);
  const lcps = plan.elements.filter((e) => e.type === 'launch-control-point');

  // Zone intrusions
  for (const z of zones) {
    const src = byId.get(z.elementId)!;
    const srcName = name(src);
    if (z.kind === 'personnel') {
      for (const o of occupied) {
        const d = distanceToElement(z.centre, o);
        if (o.type === 'range-safety-post') {
          const half = rangeSafetyDistance(z.radiusM);
          if (d < half)
            push({ severity: 'warning', area: 'PERSONNEL', message: `${name(o)} is ${fmtM(d)} from ${srcName}, inside the ${fmtM(half)} range safety minimum`, source: SOURCES.tripoliHalf, elementIds: [o.id, src.id] });
          else if (d < z.radiusM)
            push({ severity: 'caution', area: 'PERSONNEL', message: `${name(o)} is ${fmtM(d)} from ${srcName}, inside the ${fmtM(z.radiusM)} safe distance. Allowed only for range safety personnel with RSO approval`, source: SOURCES.tripoliHalf, elementIds: [o.id, src.id] });
        } else if (d < z.radiusM) {
          push({ severity: 'warning', area: 'PERSONNEL', message: `${name(o)} is ${fmtM(d)} from ${srcName} < ${fmtM(z.radiusM)} safe distance (${z.detail})`, source: SOURCES.tripoliTable, elementIds: [o.id, src.id] });
        }
      }
    }
    if (z.kind === 'flammable') {
      for (const f of flammable) {
        if (f.id === src.id) continue;
        const d = distanceToElement(z.centre, f);
        if (d < z.radiusM)
          push({ severity: 'warning', area: 'FIRE', message: `${name(f)} (flammable) is ${fmtM(d)} from ${srcName} < ${fmtM(z.radiusM)} flammable clear radius`, source: z.source, elementIds: [f.id, src.id] });
      }
    }
    if (z.kind === 'clear-zone') {
      const storage = src.params.state === 'storage';
      for (const o of occupied) {
        const d = distanceToElement(z.centre, o);
        if (d < z.radiusM)
          push({ severity: storage ? 'caution' : 'warning', area: 'PROP', message: `${name(o)} is ${fmtM(d)} from ${srcName} < ${fmtM(z.radiusM)} clear zone (${z.detail})${storage ? ', while in storage' : ''}`, source: launch.includes(src) ? `${SOURCES.dtegClearZone}; ${SOURCES.tripoliLiquidPersons}` : SOURCES.dtegClearZone, elementIds: [o.id, src.id] });
      }
    }
    if (z.kind === 'pyro-ignition' || z.kind === 'pyro-smoking') {
      for (const ig of ignition) {
        const d = distanceToElement(z.centre, ig);
        if (d >= z.radiusM) continue;
        if (z.kind === 'pyro-ignition')
          push({ severity: 'warning', area: 'PYRO', message: `${name(ig)} (ignition source) is ${fmtM(d)} from ${srcName} < ${fmtM(z.radiusM)} (12 ft)`, source: z.source, elementIds: [ig.id, src.id] });
        else if (d >= PYRO_IGNITION_M)
          push({ severity: 'caution', area: 'PYRO', message: `${name(ig)} is ${fmtM(d)} from ${srcName}, inside the ${fmtM(z.radiusM)} (25 ft) no-smoking radius`, source: z.source, elementIds: [ig.id, src.id] });
      }
    }
  }

  // Launch and test sources
  for (const s of launch) {
    const p = s.params;
    const impulse = num(p.impulseNs);
    if (!(impulse > 0)) {
      push({ severity: 'caution', area: 'RANGE', message: `Enter the total installed impulse for ${name(s)} to set its safe distances`, source: SOURCES.tripoliTable, elementIds: [s.id] });
      continue;
    }
    const sd = personnelSafeDistance(impulse, Boolean(p.complex))!;
    if (sd.beyondTable)
      push({ severity: 'caution', area: 'RANGE', message: `${name(s)} impulse ${impulse} N·s is above the Safe Distance Table; the RSO sets the distance (showing ${fmtM(sd.metres)})`, source: SOURCES.tripoliTable, elementIds: [s.id] });
    if (p.teamControl) {
      if (lcps.length === 0) continue;
      const nearest = Math.min(...lcps.map((l) => distance(anchorOf(s), anchorOf(l))));
      if (nearest > CONTROL_RANGE_MIN_M)
        push({ severity: 'caution', area: 'GROUND', message: `Nearest launch control point is ${fmtM(nearest)} from ${name(s)}, beyond the 914 m (3000 ft) minimum control range. Confirm your system reaches it`, source: SOURCES.dtegControlRange, elementIds: [s.id] });
    }
    if (p.propulsion !== 'solid') {
      const cz = launchClearZone(s);
      if (!cz)
        push({ severity: 'caution', area: 'PROP', message: `Enter run tank volume and pressure, or propellant mass, for ${name(s)} to size its clear zone`, source: SOURCES.dtegClearZone, elementIds: [s.id] });
      else if (cz.fragmentMethod === 'missing')
        push({ severity: 'caution', area: 'PROP', message: `${name(s)}: TNT equivalent is under 45 kg (100 lb), so enter a fragment distance from your own analysis. Clear zones must cover overpressure and shrapnel`, source: SOURCES.rrSitePlan, elementIds: [s.id] });
    }
  }

  // Pressure vessels
  for (const v of plan.elements.filter((e) => typeOf(e.type).traits.pressureVessel)) {
    const cz = vesselClearZone(v);
    if (cz && cz.fragmentMethod === 'missing')
      push({ severity: 'caution', area: 'PROP', message: `${name(v)}: enter a fragment distance from your own analysis (TNT equivalent under 45 kg / 100 lb). Clear zones must cover overpressure and shrapnel`, source: SOURCES.rrSitePlan, elementIds: [v.id] });
  }

  // Required fields (itemized lists, anchors, terrain methods)
  for (const e of plan.elements) {
    for (const f of typeOf(e.type).fields) {
      if (!f.required) continue;
      const v = e.params[f.key];
      const missing = v === undefined || v === '' || (f.kind === 'number' && !(num(v) > 0));
      if (missing && !(f.key === 'impulseNs'))
        push({ severity: 'caution', area: 'PLAN', message: `${name(e)}: enter ${f.label.toLowerCase()}`, source: SOURCES.rrSitePlan, elementIds: [e.id] });
    }
  }

  // Presence checks
  const has = (t: string) => plan.elements.some((e) => e.type === t);
  if (launch.length === 0)
    push({ severity: 'caution', area: 'PLAN', message: 'Place a launch tower, launch pad or test stand', source: SOURCES.rrSitePlan, elementIds: [] });
  if (launch.length > 0 && lcps.length === 0)
    push({ severity: 'caution', area: 'PERSONNEL', message: 'Place the launch control point where personnel will be during the launch or test', source: SOURCES.rrSitePlan, elementIds: [] });
  const pyroOps = plan.elements.some((e) => typeOf(e.type).traits.pyro) || launch.length > 0;
  if (pyroOps && !has('fire-extinguisher'))
    push({ severity: 'warning', area: 'FIRE', message: 'No fire extinguisher placed. One must be present during all pyrotechnic operations', source: SOURCES.dtegExtinguisher, elementIds: [] });
  if (plan.elements.length > 0 && !has('first-aid-kit'))
    push({ severity: 'info', area: 'SAFETY', message: 'No first aid kit placed', source: SOURCES.rrSitePlan, elementIds: [] });
  if (has('guy-wire') && !has('anchor-point'))
    push({ severity: 'caution', area: 'PLAN', message: 'Guy wires are drawn but no anchor points are placed', source: SOURCES.rrSitePlan, elementIds: [] });

  // Personnel
  const people = plan.personnel;
  if (people.length === 0) {
    if (plan.elements.length > 0)
      push({ severity: 'info', area: 'PERSONNEL', message: 'Add personnel to plan stations and PPE for each phase', source: SOURCES.rrSitePlan, elementIds: [] });
  } else {
    const crew = people.filter((p) => p.redFlagCrew);
    if (crew.length > RED_FLAG_MAX_CREW)
      push({ severity: 'warning', area: 'PERSONNEL', message: `${crew.length} people are on the Red flag arming crew > ${RED_FLAG_MAX_CREW} allowed`, source: SOURCES.supRedFlag, elementIds: [] });
    if (!people.some((p) => p.role === 'safety-officer'))
      push({ severity: 'caution', area: 'PERSONNEL', message: 'No safety officer assigned', source: SOURCES.dtegSafetyOfficer, elementIds: [] });
    const pocs = people.filter((p) => p.role === 'poc').length;
    if (pocs !== 1)
      push({ severity: 'caution', area: 'PERSONNEL', message: pocs === 0 ? 'No point of contact assigned' : `${pocs} points of contact assigned; designate one`, source: SOURCES.supPoc, elementIds: [] });
    const pyroPeople = people.filter((p) => p.activities.includes('pyro')).length;
    if (pyroPeople === 1)
      push({ severity: 'caution', area: 'PYRO', message: 'Only one person handles pyrotechnics. Use the buddy system', source: SOURCES.dtegBuddy, elementIds: [] });
    for (const person of people) {
      const missing = requiredPpe(person.activities).filter((id) => !person.ppe.includes(id));
      if (missing.length)
        push({ severity: 'caution', area: 'PPE', message: `${person.name || 'Unnamed'} needs ${missing.map(ppeName).join(', ').toLowerCase()}`, source: 'LC DTEG R4 §12.3.4', elementIds: [] });
    }
    // Stations by phase
    const personnelZones = zones.filter((z) => z.kind === 'personnel');
    const inHazard = (stationId: string) => {
      const st = byId.get(stationId);
      if (!st) return false;
      if (typeOf(st.type).traits.launchSource) return true;
      return personnelZones.some((z) => distanceToElement(z.centre, st) < z.radiusM && z.elementId !== st.id);
    };
    for (const person of people) {
      const who = person.name || 'Unnamed';
      const red = person.stations.red;
      if (red && inHazard(red) && !person.redFlagCrew)
        push({ severity: 'warning', area: 'PERSONNEL', message: `${who} is at the pad during Red flag but is not on the arming crew`, source: SOURCES.supRedFlag, elementIds: [red] });
      const t0 = person.stations.launch;
      if (!t0)
        push({ severity: 'caution', area: 'PERSONNEL', message: `${who} has no station at T−0`, source: SOURCES.supRedFlag, elementIds: [] });
      else if (inHazard(t0))
        push({ severity: 'warning', area: 'PERSONNEL', message: `${who} is inside a pad safe distance at T−0. Everyone returns to the launch control point`, source: SOURCES.supRedFlag, elementIds: [t0] });
      for (const ph of PHASES) {
        const sid = person.stations[ph.id];
        if (sid && !byId.has(sid))
          push({ severity: 'caution', area: 'PERSONNEL', message: `${who}: the ${ph.name.toLowerCase()} station was deleted`, source: SOURCES.rrSitePlan, elementIds: [] });
      }
    }
  }

  const counts = { warning: 0, caution: 0, info: 0 };
  for (const c of checks) if (c.severity !== 'nominal') counts[c.severity]++;
  const order = { warning: 0, caution: 1, info: 2, nominal: 3 } as const;
  checks.sort((a, b) => order[a.severity] - order[b.severity]);
  return { zones, checks, counts };
}
