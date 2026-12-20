/** Core data model for a site plan. Positions are WGS84 lat/lng; sizes are metres. */

export type LatLng = { lat: number; lng: number };

export type Geometry = 'point' | 'line' | 'area';

export type ElementTypeId =
  // Launch and test
  | 'launch-tower'
  | 'lc-launch-pad'
  | 'test-stand'
  | 'launch-trailer'
  | 'blast-deflector'
  | 'anchor-point'
  | 'guy-wire'
  // Ground support equipment
  | 'gse-panel'
  | 'fill-line'
  | 'control-cable'
  | 'power-cable'
  | 'generator'
  | 'antenna-tower'
  // Energetics and pressurized fluids
  | 'oxidizer-cylinder'
  | 'pressurant-cylinder'
  | 'fuel-storage'
  | 'pyro-storage'
  | 'marshalling-area'
  // Safety gear
  | 'fire-extinguisher'
  | 'first-aid-kit'
  | 'fire-blanket'
  | 'water-supply'
  | 'shovel'
  | 'eyewash'
  | 'ppe-station'
  // Terrain
  | 'berm'
  | 'ditch'
  | 'trench'
  | 'wall'
  | 'buried-cable'
  // Access and personnel
  | 'launch-control-point'
  | 'personnel-area'
  | 'work-tent'
  | 'range-safety-post'
  | 'vehicle-route'
  | 'vehicle-parking'
  | 'vegetation-clear-zone'
  // Other
  | 'other-item'
  | 'other-line'
  | 'other-area';

/** Free-form parameters. Each element type declares which fields it uses in the catalogue. */
export type Params = Record<string, number | string | boolean | undefined>;

export interface SiteElement {
  id: string;
  type: ElementTypeId;
  label: string;
  /** Point elements: one point. Lines: two or more. Areas: three or more. */
  points: LatLng[];
  /** Footprint for point elements, metres. */
  width: number;
  length: number;
  /** Degrees clockwise from true north. Used for footprint, deflector and launch azimuth. */
  rotation: number;
  quantity: number;
  notes: string;
  params: Params;
}

export type PhaseId = 'setup' | 'yellow' | 'red' | 'launch';

export type ActivityId =
  | 'pyro'
  | 'propellant'
  | 'pressurization'
  | 'tower-raise'
  | 'arming'
  | 'electronics';

export type RoleId =
  | 'poc'
  | 'safety-officer'
  | 'launch-director'
  | 'gse-lead'
  | 'propulsion'
  | 'recovery'
  | 'avionics'
  | 'structures'
  | 'member';

export interface Person {
  id: string;
  name: string;
  role: RoleId;
  /** Authorized to stay at the pad during Red Flag (LC DTEG 2026 Supplement 5.1.4). */
  redFlagCrew: boolean;
  activities: ActivityId[];
  /** Element id where the person is during each phase, or '' if unassigned. */
  stations: Record<PhaseId, string>;
  /** PPE item ids this person has been issued. */
  ppe: string[];
}

export interface SitePlan {
  version: 1;
  name: string;
  teamNumber: string;
  siteId: string;
  /** Map centre the plan was made around. */
  origin: LatLng;
  elements: SiteElement[];
  personnel: Person[];
  /** Element id of the pad all dimensions are measured from. Empty = first launch/test element. */
  referenceId: string;
  updatedAt: string;
}

export type Severity = 'warning' | 'caution' | 'info' | 'nominal';

export interface Check {
  id: string;
  severity: Severity;
  /** Subsystem label shown in the alert, e.g. PERSONNEL, PROP, GROUND. */
  area: string;
  message: string;
  /** Rule source, e.g. "Tripoli USC 13-17". */
  source: string;
  elementIds: string[];
}
