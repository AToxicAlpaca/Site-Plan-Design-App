import { typeOf } from './catalog';
import { fromLocal, toLocal } from './geo';
import { siteById, SITES } from './sites';
import type { ElementTypeId, LatLng, Person, SiteElement, SitePlan } from './types';

export const newId = () => Math.random().toString(36).slice(2, 10);

export function newPlan(siteId = 'lc-advanced'): SitePlan {
  const site = siteById(siteId) ?? SITES[0];
  return {
    version: 1,
    name: 'Untitled site plan',
    teamNumber: '',
    siteId: site.id,
    origin: site.centre,
    elements: [],
    personnel: [],
    referenceId: '',
    updatedAt: new Date().toISOString(),
  };
}

export function newElement(type: ElementTypeId, points: LatLng[], existing: SiteElement[] = []): SiteElement {
  const t = typeOf(type);
  const n = existing.filter((e) => e.type === type).length + 1;
  return {
    id: newId(),
    type,
    label: `${t.name} ${n}`,
    points,
    width: t.width,
    length: t.length,
    rotation: 0,
    quantity: 1,
    notes: '',
    params: { ...t.defaults },
  };
}

export function newPerson(n: number): Person {
  return {
    id: newId(),
    name: `Person ${n}`,
    role: 'member',
    redFlagCrew: false,
    activities: [],
    stations: { setup: '', yellow: '', red: '', launch: '' },
    ppe: [],
  };
}

/** Moves every element by the offset between two origins, keeping the layout's shape. */
export function moveLayout(plan: SitePlan, to: LatLng): SitePlan {
  const from = plan.origin;
  return {
    ...plan,
    origin: to,
    elements: plan.elements.map((e) => ({
      ...e,
      points: e.points.map((p) => {
        const l = toLocal(from, p);
        return fromLocal(to, l.x, l.y);
      }),
    })),
  };
}

/** Validates the shape of an imported plan file. Throws with a message a user can act on. */
export function parsePlan(text: string): SitePlan {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON. Choose a site plan saved from this app.');
  }
  const p = data as Partial<SitePlan>;
  if (!p || p.version !== 1 || !Array.isArray(p.elements) || !Array.isArray(p.personnel) || !p.origin)
    throw new Error('The file is not a site plan from this app (version 1).');
  for (const e of p.elements) {
    if (!typeOf(e.type)) throw new Error(`Unknown element type "${e.type}" in the file.`);
  }
  return p as SitePlan;
}
