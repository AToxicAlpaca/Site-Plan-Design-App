import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import { moveLayout, newPlan } from '../domain/plan';
import type { Person, SiteElement, SitePlan } from '../domain/types';

const STORAGE_KEY = 'arbalest-site-plan:v1';

export type Action =
  | { type: 'load'; plan: SitePlan }
  | { type: 'meta'; patch: Partial<Pick<SitePlan, 'name' | 'teamNumber' | 'referenceId' | 'origin' | 'siteId'>> }
  | { type: 'move-origin'; origin: SitePlan['origin']; moveElements: boolean }
  | { type: 'add-element'; element: SiteElement }
  | { type: 'update-element'; id: string; patch: Partial<SiteElement>; coalesce?: boolean }
  | { type: 'delete-element'; id: string }
  | { type: 'add-person'; person: Person }
  | { type: 'update-person'; id: string; patch: Partial<Person> }
  | { type: 'delete-person'; id: string }
  | { type: 'undo' }
  | { type: 'redo' };

interface State {
  plan: SitePlan;
  past: SitePlan[];
  future: SitePlan[];
  /** Key of the last coalescing edit, so typing in one field makes one undo step. */
  lastKey: string;
}

function apply(plan: SitePlan, a: Action): SitePlan {
  switch (a.type) {
    case 'load':
      return a.plan;
    case 'meta':
      return { ...plan, ...a.patch };
    case 'move-origin':
      return a.moveElements ? moveLayout(plan, a.origin) : { ...plan, origin: a.origin };
    case 'add-element':
      return { ...plan, elements: [...plan.elements, a.element] };
    case 'update-element':
      return { ...plan, elements: plan.elements.map((e) => (e.id === a.id ? { ...e, ...a.patch } : e)) };
    case 'delete-element':
      return {
        ...plan,
        elements: plan.elements.filter((e) => e.id !== a.id),
        referenceId: plan.referenceId === a.id ? '' : plan.referenceId,
      };
    case 'add-person':
      return { ...plan, personnel: [...plan.personnel, a.person] };
    case 'update-person':
      return { ...plan, personnel: plan.personnel.map((p) => (p.id === a.id ? { ...p, ...a.patch } : p)) };
    case 'delete-person':
      return { ...plan, personnel: plan.personnel.filter((p) => p.id !== a.id) };
    default:
      return plan;
  }
}

function reducer(s: State, a: Action): State {
  if (a.type === 'undo') {
    if (!s.past.length) return s;
    return { plan: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.plan, ...s.future], lastKey: '' };
  }
  if (a.type === 'redo') {
    if (!s.future.length) return s;
    return { plan: s.future[0], past: [...s.past, s.plan], future: s.future.slice(1), lastKey: '' };
  }
  const next = { ...apply(s.plan, a), updatedAt: new Date().toISOString() };
  const key = a.type === 'update-element' && a.coalesce ? `${a.id}:${Object.keys(a.patch).join()}` : '';
  if (key && key === s.lastKey) return { ...s, plan: next };
  return { plan: next, past: [...s.past.slice(-99), s.plan], future: [], lastKey: key };
}

function loadInitial(): State {
  let plan = newPlan();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) plan = JSON.parse(raw) as SitePlan;
  } catch {
    /* fall back to a new plan */
  }
  return { plan, past: [], future: [], lastKey: '' };
}

const Ctx = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitial);
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(state.plan)), 300);
    return () => clearTimeout(t);
  }, [state.plan]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlan() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePlan outside PlanProvider');
  return v;
}
