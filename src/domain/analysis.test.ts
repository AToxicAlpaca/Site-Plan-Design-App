import { describe, expect, it } from 'vitest';
import { analyze, distanceToElement } from './analysis';
import { destination } from './geo';
import { newElement, newPerson, newPlan } from './plan';
import type { SitePlan } from './types';

const origin = { lat: 47.99, lng: -81.85 };

function planWithPad(impulse: number): SitePlan {
  const plan = newPlan();
  plan.origin = origin;
  const pad = newElement('launch-tower', [origin]);
  pad.params = { ...pad.params, impulseNs: impulse, propulsion: 'solid', teamControl: false };
  plan.elements.push(pad);
  const ext = newElement('fire-extinguisher', [destination(origin, 0, 400)]);
  const kit = newElement('first-aid-kit', [destination(origin, 0, 400)]);
  plan.elements.push(ext, kit);
  return plan;
}

describe('analyze', () => {
  it('warns when the control point is inside the safe distance', () => {
    const plan = planWithPad(9000); // M single: 150 m
    plan.elements.push(newElement('launch-control-point', [destination(origin, 90, 100)]));
    const a = analyze(plan);
    const w = a.checks.filter((c) => c.severity === 'warning' && c.area === 'PERSONNEL');
    expect(w).toHaveLength(1);
    expect(w[0].message).toMatch(/150\u00a0m safe distance/);
  });

  it('passes when the control point is outside the safe distance', () => {
    const plan = planWithPad(9000);
    plan.elements.push(newElement('launch-control-point', [destination(origin, 90, 200)]));
    const a = analyze(plan);
    expect(a.counts.warning).toBe(0);
  });

  it('allows range safety posts at half distance with a caution', () => {
    const plan = planWithPad(9000);
    plan.elements.push(newElement('launch-control-point', [destination(origin, 90, 300)]));
    plan.elements.push(newElement('range-safety-post', [destination(origin, 180, 100)]));
    const a = analyze(plan);
    expect(a.counts.warning).toBe(0);
    expect(a.checks.some((c) => c.severity === 'caution' && /RSO approval/.test(c.message))).toBe(true);
  });

  it('flags ignition sources near pyrotechnics', () => {
    const plan = planWithPad(9000);
    const py = newElement('pyro-storage', [destination(origin, 270, 300)]);
    py.params = { contents: 'BP', massG: 10 };
    plan.elements.push(py, newElement('generator', [destination(origin, 270, 302)]));
    const a = analyze(plan);
    expect(a.checks.some((c) => c.area === 'PYRO' && c.severity === 'warning')).toBe(true);
  });

  it('flags flammable items inside the flammable clear radius', () => {
    const plan = planWithPad(9000); // M: 19 m
    plan.elements.push(newElement('generator', [destination(origin, 45, 10)]));
    const a = analyze(plan);
    expect(a.checks.some((c) => c.area === 'FIRE' && c.severity === 'warning')).toBe(true);
  });

  it('warns about missing extinguisher and too many red flag crew', () => {
    const plan = planWithPad(9000);
    plan.elements = plan.elements.filter((e) => e.type !== 'fire-extinguisher');
    for (let i = 0; i < 6; i++) {
      const p = newPerson(i);
      p.redFlagCrew = true;
      plan.personnel.push(p);
    }
    const a = analyze(plan);
    expect(a.checks.some((c) => /fire extinguisher/.test(c.message))).toBe(true);
    expect(a.checks.some((c) => /6 people are on the Red flag/.test(c.message))).toBe(true);
  });

  it('measures distance to a footprint edge, not the centre', () => {
    const tent = newElement('work-tent', [destination(origin, 0, 10)]);
    tent.width = 4;
    tent.length = 4;
    expect(distanceToElement(origin, tent)).toBeCloseTo(8, 0);
  });
});
