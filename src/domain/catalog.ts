import type { ElementTypeId, Geometry, Params } from './types';

export type CategoryId = 'launch' | 'gse' | 'energetics' | 'safety' | 'terrain' | 'access' | 'other';

export const CATEGORIES: { id: CategoryId; name: string; note: string }[] = [
  { id: 'launch', name: 'Launch and test', note: 'Pad, trailers, deflectors, anchors' },
  { id: 'gse', name: 'Ground support', note: 'GSE, plumbing, wiring, generators' },
  { id: 'energetics', name: 'Energetics and pressurized fluids', note: 'Cylinders, fuels, oxidizers, pyrotechnics' },
  { id: 'safety', name: 'Safety gear', note: 'Location and inventory' },
  { id: 'terrain', name: 'Terrain features', note: 'Berms, ditches, trenches, walls, buried runs' },
  { id: 'access', name: 'Personnel and access', note: 'Control point, tents, routes, parking' },
  { id: 'other', name: 'Other', note: 'Anything not in the lists above' },
];

// Common choices for dropdowns. Every dropdown also takes a typed "Other" value.
export const OXIDIZERS = ['nitrous oxide', 'liquid oxygen', 'gaseous oxygen', 'hydrogen peroxide'];
export const PRESSURANTS = ['nitrogen', 'helium', 'air', 'argon', 'carbon dioxide'];
export const FUELS = ['gasoline', 'diesel', 'kerosene (RP-1, Jet A)', 'ethanol', 'isopropyl alcohol', 'methanol', 'propane', 'liquid methane', 'paraffin grain', 'HTPB grain', 'ABS grain'];
export const GENERATOR_FUELS = ['gasoline', 'diesel', 'propane'];
export const PYRO = ['black powder', 'e-matches', 'igniters', 'solid rocket motor', 'pyrogen charges', 'Pyrodex', 'nichrome igniters'];
export const FLUIDS = ['nitrous oxide', 'liquid oxygen', 'nitrogen', 'helium', 'kerosene (RP-1, Jet A)', 'ethanol', 'isopropyl alcohol', 'water'];
export const VEHICLES = ['pickup truck', 'car', 'van', 'ATV or UTV', 'trailer'];
export const EXTINGUISHERS = ['ABC dry chemical', 'BC dry chemical', 'CO2', 'water', 'Class D (metal fires)'];

/** combo = dropdown of common choices plus a typed "Other" value. */
export type FieldKind = 'number' | 'text' | 'select' | 'combo' | 'bool';

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  unit?: string;
  options?: string[];
  help?: string;
  /** A missing value raises a caution in the checks. */
  required?: boolean;
  min?: number;
  step?: number;
}

/** Hazard and logistics roles an element type plays in the checks. */
export interface Traits {
  /** Launch rail, tower or test stand: source of the personnel safe distance. */
  launchSource?: boolean;
  /** Pressure vessel: source of an FAA 437.53-1 clear zone. */
  pressureVessel?: boolean;
  /** Pyrotechnics: keep ignition sources away. */
  pyro?: boolean;
  /** Burns: keep out of the flammable clear radius of a pad. */
  flammable?: boolean;
  /** Sparks, flame or hot exhaust. */
  ignition?: boolean;
  /** People are there during operations. */
  occupied?: boolean;
  /** Counts toward the safety gear inventory. */
  safetyGear?: boolean;
  /** Energetic material that must be itemized in the site plan. */
  energetic?: boolean;
  terrain?: boolean;
}

export interface ElementType {
  id: ElementTypeId;
  name: string;
  category: CategoryId;
  geometry: Geometry;
  /** Short code drawn on the map symbol. */
  code: string;
  width: number;
  length: number;
  description: string;
  source?: string;
  fields: FieldDef[];
  defaults: Params;
  traits: Traits;
}

const launchFields: FieldDef[] = [
  { key: 'impulseNs', label: 'Total installed impulse', kind: 'number', unit: 'N·s', required: true, min: 0, step: 1, help: 'Sets the personnel safe distance.' },
  { key: 'complex', label: 'Complex (multi-stage or clustered)', kind: 'bool' },
  { key: 'propulsion', label: 'Propulsion', kind: 'select', options: ['solid', 'hybrid', 'liquid'] },
  { key: 'sparky', label: 'Sparky motor', kind: 'bool', help: 'Adds 50% to the flammable clear radius.' },
  { key: 'altitudeM', label: 'Maximum expected altitude', kind: 'number', unit: 'm AGL', min: 0, step: 10 },
  { key: 'teamControl', label: 'Team-provided launch control', kind: 'bool', help: 'Must reach at least 914\u00a0m (3000\u00a0ft).' },
  { key: 'tankVolumeL', label: 'Run tank gas volume', kind: 'number', unit: 'L', min: 0, step: 0.1, help: 'Hybrid or liquid: gas or ullage volume at pressure.' },
  { key: 'tankMPa', label: 'Run tank MEOP (gauge)', kind: 'number', unit: 'MPa', min: 0, step: 0.1 },
  { key: 'gas', label: 'Pressurizing gas', kind: 'combo', options: [...OXIDIZERS, ...PRESSURANTS] },
  { key: 'propellantKg', label: 'Propellant on board', kind: 'number', unit: 'kg', min: 0, step: 0.1 },
  { key: 'yieldFactor', label: 'Explosive yield factor', kind: 'number', min: 0, step: 0.05, help: 'Fraction of propellant that could explode; 0.2 for LOX and kerosene.' },
  { key: 'fragmentM', label: 'Fragment distance (team analysis)', kind: 'number', unit: 'm', min: 0, step: 1, help: 'Needed when the TNT equivalent is under 45\u00a0kg (100\u00a0lb).' },
];

const vesselFields = (contents: string[]): FieldDef[] => [
  { key: 'gas', label: 'Contents', kind: 'combo', options: contents },
  { key: 'volumeL', label: 'Gas volume per cylinder', kind: 'number', unit: 'L', required: true, min: 0, step: 0.1, help: 'Water volume for gas cylinders; vapour space for liquefied gas.' },
  { key: 'pressureMPa', label: 'Pressure (gauge)', kind: 'number', unit: 'MPa', required: true, min: 0, step: 0.1 },
  { key: 'contentsKg', label: 'Contents mass per cylinder', kind: 'number', unit: 'kg', min: 0, step: 0.1 },
  { key: 'yieldFactor', label: 'Explosive yield factor', kind: 'number', min: 0, step: 0.05 },
  { key: 'fragmentM', label: 'Fragment distance (team analysis)', kind: 'number', unit: 'm', min: 0, step: 1 },
  { key: 'state', label: 'Use', kind: 'select', options: ['during test', 'storage'] },
];

const gearFields: FieldDef[] = [{ key: 'spec', label: 'Specification', kind: 'text' }];

const terrainFields: FieldDef[] = [
  { key: 'sizeM', label: 'Height or depth', kind: 'number', unit: 'm', min: 0, step: 0.1 },
  { key: 'method', label: 'How it will be built without heavy equipment', kind: 'text', required: true },
];

const occupiedFields: FieldDef[] = [
  { key: 'structures', label: 'Structures and gear', kind: 'text', help: 'Tents, canopies, tables, bunkers, trailers.' },
  { key: 'capacity', label: 'People', kind: 'number', min: 0, step: 1 },
];

const otherFields: FieldDef[] = [
  { key: 'description', label: 'What it is', kind: 'text', required: true },
  { key: 'amount', label: 'Amount (mass, volume or size)', kind: 'text' },
  { key: 'isFlammable', label: 'Flammable', kind: 'bool' },
  { key: 'isIgnition', label: 'Ignition source (sparks, flame, engine)', kind: 'bool' },
  { key: 'isOccupied', label: 'People stay here during operations', kind: 'bool' },
  { key: 'isEnergetic', label: 'Hazardous material to itemize', kind: 'bool' },
];

function t(
  id: ElementTypeId,
  name: string,
  category: CategoryId,
  geometry: Geometry,
  code: string,
  size: [number, number],
  description: string,
  traits: Traits,
  fields: FieldDef[] = [],
  defaults: Params = {},
  source?: string,
): ElementType {
  return { id, name, category, geometry, code, width: size[0], length: size[1], description, traits, fields, defaults, source };
}

export const ELEMENT_TYPES: ElementType[] = [
  // Launch and test
  t('launch-tower', 'Launch tower or rail (team)', 'launch', 'point', 'LT', [3, 6], 'Team launch tower or rail. Source of the personnel safe distance. Rotation is the launch azimuth.', { launchSource: true }, launchFields, { propulsion: 'hybrid', gas: 'nitrous oxide', yieldFactor: 0.2, teamControl: true }, 'R&R §5.9'),
  t('lc-launch-pad', 'LC launch pad (LCRA rail)', 'launch', 'point', 'LP', [3, 6], 'Launch Canada-provided 18.5\u00a0ft rail on a boom and base.', { launchSource: true }, launchFields, { propulsion: 'solid', gas: 'nitrous oxide', yieldFactor: 0.2, teamControl: false }, 'DTEG §11.1.1'),
  t('test-stand', 'Static test stand', 'launch', 'point', 'TS', [2, 3], 'Engine test stand. Rotation is the thrust direction.', { launchSource: true }, launchFields, { propulsion: 'hybrid', gas: 'nitrous oxide', yieldFactor: 0.2, teamControl: true }, 'R&R §5.9'),
  t('launch-trailer', 'Launch trailer', 'launch', 'point', 'TR', [2.4, 6], 'Trailer that stays in the launch area.', {}, [], {}, 'R&R §5.9'),
  t('blast-deflector', 'Blast deflector', 'launch', 'point', 'BD', [1.5, 1.5], 'Rotation is the direction the exhaust is deflected.', {}, [{ key: 'rangeDeg', label: 'Permissible range of directions (±)', kind: 'number', unit: '°', min: 0, step: 1 }], { rangeDeg: 0 }, 'R&R §5.9'),
  t('anchor-point', 'Anchor point', 'launch', 'point', 'AN', [0.6, 0.6], 'Guy wire, cable or stand anchor.', {}, [
    { key: 'anchorType', label: 'Anchor type', kind: 'select', options: ['ground screw anchor', 'driven stake', 'concrete block', 'sandbags', 'rock anchor', 'other'] },
    { key: 'size', label: 'Size or rating', kind: 'text', required: true },
    { key: 'soilPlan', label: 'Alternative for sand, gravel or bedrock', kind: 'text' },
  ], { anchorType: 'ground screw anchor' }, 'R&R §5.9'),
  t('guy-wire', 'Guy wire', 'launch', 'line', 'GW', [0, 0], 'Draw from the tower to the anchor.', {}, [{ key: 'size', label: 'Wire size', kind: 'text' }], {}, 'R&R §5.9'),
  // Ground support
  t('gse-panel', 'GSE panel or fill station', 'gse', 'point', 'GS', [1, 1.5], 'Valve box, fill cart or GSE control panel.', {}, [{ key: 'description', label: 'Description', kind: 'text' }], {}, 'R&R §5.9'),
  t('fill-line', 'Plumbing line', 'gse', 'line', 'PL', [0, 0], 'Fill, vent or dump line.', {}, [{ key: 'fluid', label: 'Fluid', kind: 'combo', options: FLUIDS }, { key: 'sizeIn', label: 'Size', kind: 'text' }], {}, 'R&R §5.9'),
  t('control-cable', 'Control or data cable', 'gse', 'line', 'CC', [0, 0], 'Control transmission wiring between GSE and the control point.', {}, [{ key: 'description', label: 'Description', kind: 'text' }], {}, 'R&R §5.9'),
  t('power-cable', 'Electrical wiring', 'gse', 'line', 'PW', [0, 0], 'Power wiring.', {}, [{ key: 'voltage', label: 'Voltage', kind: 'number', unit: 'V', min: 0 }], {}, 'R&R §5.9'),
  t('generator', 'Generator', 'gse', 'point', 'GN', [1, 1], 'Fuel-burning generator: an ignition source and a flammable item.', { ignition: true, flammable: true, energetic: true }, [
    { key: 'fuel', label: 'Fuel', kind: 'combo', options: GENERATOR_FUELS },
    { key: 'fuelL', label: 'Fuel on site', kind: 'number', unit: 'L', min: 0, required: true },
    { key: 'powerKw', label: 'Power', kind: 'number', unit: 'kW', min: 0 },
  ], { fuel: 'gasoline' }, 'R&R §5.9'),
  t('antenna-tower', 'Antenna tower', 'gse', 'point', 'AT', [1, 1], 'Telemetry or control antenna mast.', {}, [{ key: 'heightM', label: 'Height', kind: 'number', unit: 'm', min: 0 }], {}, 'R&R §5.9'),
  // Energetics and pressurized fluids
  t('oxidizer-cylinder', 'Oxidizer cylinder', 'energetics', 'point', 'OX', [0.5, 0.5], 'Oxidizer supply cylinder (for example nitrous oxide).', { pressureVessel: true, energetic: true }, vesselFields(OXIDIZERS), { gas: 'nitrous oxide', state: 'during test', yieldFactor: 0 }, 'R&R §5.9'),
  t('pressurant-cylinder', 'Compressed gas cylinder', 'energetics', 'point', 'CG', [0.5, 0.5], 'Pressurant or purge gas cylinder.', { pressureVessel: true, energetic: true }, vesselFields(PRESSURANTS), { gas: 'nitrogen', state: 'during test', yieldFactor: 0 }, 'R&R §5.9'),
  t('fuel-storage', 'Fuel storage', 'energetics', 'point', 'FU', [1, 1], 'Liquid fuel containers.', { flammable: true, energetic: true }, [
    { key: 'fuel', label: 'Fuel', kind: 'combo', options: FUELS, required: true },
    { key: 'volumeL', label: 'Volume', kind: 'number', unit: 'L', min: 0, required: true },
  ], {}, 'R&R §5.9'),
  t('pyro-storage', 'Pyrotechnics', 'energetics', 'point', 'PY', [0.6, 0.6], 'Black powder, e-matches, igniters or solid motors.', { pyro: true, flammable: true, energetic: true }, [
    { key: 'contents', label: 'Contents', kind: 'combo', options: PYRO, required: true },
    { key: 'massG', label: 'Net energetic mass', kind: 'number', unit: 'g', min: 0, required: true },
  ], {}, 'R&R §5.9'),
  t('marshalling-area', 'Storage or marshalling area', 'energetics', 'area', 'SA', [0, 0], 'Where propellants, gases or pyrotechnics are kept before use.', {}, [{ key: 'contents', label: 'Contents', kind: 'text' }], {}, 'R&R §5.9'),
  // Safety gear
  t('fire-extinguisher', 'Fire extinguisher', 'safety', 'point', 'FE', [0.4, 0.4], 'Required wherever pyrotechnic operations take place.', { safetyGear: true }, [{ key: 'spec', label: 'Type', kind: 'combo', options: EXTINGUISHERS }, { key: 'sizeKg', label: 'Size', kind: 'number', unit: 'kg', min: 0, step: 0.5 }], { spec: 'ABC dry chemical' }, 'DTEG R12.3.17'),
  t('first-aid-kit', 'First aid kit', 'safety', 'point', 'FA', [0.4, 0.4], 'First aid kit.', { safetyGear: true }, gearFields, {}, 'R&R §5.9'),
  t('fire-blanket', 'Fire blanket', 'safety', 'point', 'FB', [0.4, 0.4], 'Fire blanket.', { safetyGear: true }, gearFields, {}, 'R&R §5.9'),
  t('water-supply', 'Water tank or pump', 'safety', 'point', 'WT', [1, 1], 'Water for firefighting or cooling.', { safetyGear: true }, [...gearFields, { key: 'volumeL', label: 'Volume', kind: 'number', unit: 'L', min: 0 }], {}, 'R&R §5.9'),
  t('shovel', 'Shovels', 'safety', 'point', 'SH', [0.4, 0.4], 'Shovels for fire control and terrain work.', { safetyGear: true }, gearFields, {}, 'R&R §5.9'),
  t('eyewash', 'Eyewash station', 'safety', 'point', 'EW', [0.4, 0.4], 'Eyewash for propellant and chemical handling.', { safetyGear: true }, gearFields),
  t('ppe-station', 'PPE station', 'safety', 'point', 'PP', [0.8, 0.8], 'Where glasses, gloves, hard hats and ESD straps are kept.', { safetyGear: true }, gearFields),
  // Terrain
  t('berm', 'Berm or embankment', 'terrain', 'line', 'BM', [0, 0], 'Earth berm.', { terrain: true }, terrainFields, {}, 'R&R §5.9'),
  t('ditch', 'Ditch', 'terrain', 'line', 'DI', [0, 0], 'Ditch.', { terrain: true }, terrainFields, {}, 'R&R §5.9'),
  t('trench', 'Trench', 'terrain', 'line', 'TN', [0, 0], 'Trench, for example for a cable or line.', { terrain: true }, terrainFields, {}, 'R&R §5.9'),
  t('wall', 'Wall', 'terrain', 'line', 'WL', [0, 0], 'Blast or barrier wall.', { terrain: true }, terrainFields, {}, 'R&R §5.9'),
  t('buried-cable', 'Buried cable run', 'terrain', 'line', 'BC', [0, 0], 'Buried cable run.', { terrain: true }, terrainFields, {}, 'R&R §5.9'),
  // Personnel and access
  t('launch-control-point', 'Launch control point', 'access', 'point', 'LCP', [6, 6], 'Where the team is during the launch or test.', { occupied: true }, occupiedFields, {}, 'R&R §5.9'),
  t('personnel-area', 'Personnel area', 'access', 'area', 'PA', [0, 0], 'Area where people wait or work.', { occupied: true }, occupiedFields, {}, 'R&R §5.9'),
  t('work-tent', 'Tent or canopy', 'access', 'point', 'TE', [3, 3], 'Work tent, canopy or integration area.', { occupied: true, flammable: true }, occupiedFields, {}, 'R&R §5.9'),
  t('range-safety-post', 'Range safety post', 'access', 'point', 'RS', [2, 2], 'Range safety personnel. May be at half the safe distance when the RSO allows.', { occupied: true }, occupiedFields),
  t('vehicle-route', 'Vehicle access route', 'access', 'line', 'VR', [0, 0], 'Required vehicle access. Note any tamping or flattening needed.', {}, [{ key: 'vehicle', label: 'Vehicle', kind: 'combo', options: VEHICLES }, { key: 'prep', label: 'Ground preparation', kind: 'text' }], {}, 'R&R §5.9'),
  t('vehicle-parking', 'Vehicle or trailer parking', 'access', 'point', 'VP', [2.5, 5], 'Parked vehicles: an ignition source.', { ignition: true }, [{ key: 'vehicle', label: 'Vehicle', kind: 'combo', options: VEHICLES }], {}, 'R&R §5.9'),
  t('vegetation-clear-zone', 'Vegetation clear zone', 'access', 'area', 'VC', [0, 0], 'Area to clear of shrubs, trees and other flammable objects.', {}, [{ key: 'method', label: 'How it will be cleared', kind: 'text' }], {}, 'R&R §5.9'),
  // Other
  t('other-item', 'Other item', 'other', 'point', 'OT', [1, 1], 'Anything not listed. Name it and mark its hazards.', {}, otherFields),
  t('other-line', 'Other line', 'other', 'line', 'OL', [0, 0], 'A line not listed: hose, rope, fence, marking.', {}, otherFields),
  t('other-area', 'Other area', 'other', 'area', 'OA', [0, 0], 'An area not listed.', {}, otherFields),
];

export const TYPE_BY_ID: Record<ElementTypeId, ElementType> = Object.fromEntries(
  ELEMENT_TYPES.map((e) => [e.id, e]),
) as Record<ElementTypeId, ElementType>;

export const typeOf = (id: ElementTypeId) => TYPE_BY_ID[id];

/** Traits of one element: the type's own, plus the hazards ticked on an "Other" element. */
export function traitsOf(e: { type: ElementTypeId; params: Params }): Traits {
  const base = TYPE_BY_ID[e.type].traits;
  if (TYPE_BY_ID[e.type].category !== 'other') return base;
  return {
    ...base,
    flammable: Boolean(e.params.isFlammable),
    ignition: Boolean(e.params.isIgnition),
    occupied: Boolean(e.params.isOccupied),
    energetic: Boolean(e.params.isEnergetic),
  };
}
