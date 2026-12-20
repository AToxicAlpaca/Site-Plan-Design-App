import type { ActivityId, PhaseId, RoleId } from './types';
import { SOURCES } from './rules';

export const PHASES: { id: PhaseId; name: string; window: string; source: string }[] = [
  { id: 'setup', name: 'Setup', window: 'Pad open, staff present', source: 'LC R&R App. D R-D7' },
  { id: 'yellow', name: 'Yellow flag', window: 'T−60 to T−10 min', source: 'Supplement 5.1.3' },
  { id: 'red', name: 'Red flag', window: 'T−10 to T−0 min', source: 'Supplement 5.1.4' },
  { id: 'launch', name: 'Launch', window: 'T−0', source: 'Supplement 5.1.4' },
];

export const ROLES: { id: RoleId; name: string }[] = [
  { id: 'poc', name: 'Point of contact' },
  { id: 'safety-officer', name: 'Safety officer' },
  { id: 'launch-director', name: 'Team launch director' },
  { id: 'gse-lead', name: 'GSE lead' },
  { id: 'propulsion', name: 'Propulsion' },
  { id: 'recovery', name: 'Recovery' },
  { id: 'avionics', name: 'Avionics' },
  { id: 'structures', name: 'Structures' },
  { id: 'member', name: 'Team member' },
];

export const roleName = (id: RoleId) => ROLES.find((r) => r.id === id)?.name ?? id;

export interface PpeItem {
  id: string;
  name: string;
  source: string;
}

export const PPE: PpeItem[] = [
  { id: 'glasses', name: 'Safety glasses or face shield', source: SOURCES.dtegEyes },
  { id: 'hardhat', name: 'Hard hat with chin strap', source: SOURCES.dtegHardhat },
  { id: 'esd', name: 'ESD wrist strap', source: SOURCES.dtegEsd },
  { id: 'propellant-ppe', name: 'Propellant PPE per SDS (gloves, face shield)', source: SOURCES.dtegPropellantPpe },
  { id: 'lei', name: 'Role lei', source: SOURCES.supLeis },
];

export const ppeName = (id: string) => PPE.find((p) => p.id === id)?.name ?? id;

export const ACTIVITIES: { id: ActivityId; name: string; ppe: string[] }[] = [
  { id: 'pyro', name: 'Pyrotechnics handling', ppe: ['glasses', 'esd'] },
  { id: 'propellant', name: 'Propellant or oxidizer handling', ppe: ['glasses', 'propellant-ppe'] },
  { id: 'pressurization', name: 'Pressurization and leak checks', ppe: ['glasses'] },
  { id: 'tower-raise', name: 'Tower raise and rail loading', ppe: ['hardhat'] },
  { id: 'arming', name: 'Arming (Red flag crew)', ppe: ['glasses', 'esd', 'lei'] },
  { id: 'electronics', name: 'Avionics and electronics', ppe: ['esd'] },
];

export const activityName = (id: ActivityId) => ACTIVITIES.find((a) => a.id === id)?.name ?? id;

/** PPE a person needs for the activities they are assigned. */
export function requiredPpe(activities: ActivityId[]): string[] {
  const set = new Set<string>();
  for (const a of activities) for (const p of ACTIVITIES.find((x) => x.id === a)?.ppe ?? []) set.add(p);
  return PPE.map((p) => p.id).filter((id) => set.has(id));
}
