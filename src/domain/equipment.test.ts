import { describe, expect, it } from 'vitest';
import { equipmentList, inventory } from './equipment';
import { newElement, newPerson, newPlan } from './plan';
import { buildModel, MODEL_SCALE } from '../export/stl';
import { destination } from './geo';

const o = { lat: 47.99, lng: -81.85 };

describe('equipment', () => {
  it('requires an extinguisher once a pad is placed and counts PPE needs', () => {
    const plan = newPlan();
    plan.elements.push(newElement('launch-tower', [o]));
    const p = newPerson(1);
    p.activities = ['pyro', 'tower-raise'];
    p.ppe = ['glasses'];
    plan.personnel.push(p);
    const list = equipmentList(plan);
    expect(list.find((l) => l.id === 'fire-extinguisher')).toMatchObject({ required: 1, have: 0 });
    expect(list.find((l) => l.id === 'hardhat')).toMatchObject({ required: 1, have: 0 });
    expect(list.find((l) => l.id === 'glasses')).toMatchObject({ required: 1, have: 1 });
  });
  it('itemizes energetics with amounts', () => {
    const plan = newPlan();
    const c = newElement('pressurant-cylinder', [o]);
    c.params = { ...c.params, volumeL: 49, pressureMPa: 15.2 };
    c.quantity = 2;
    plan.elements.push(c);
    const rows = inventory(plan);
    expect(rows[0]).toMatchObject({ category: 'Compressed gas', quantity: 2, amount: 'nitrogen, 49\u00a0L, 15.2\u00a0MPa' });
  });
});

describe('sand-table model', () => {
  it('scales 1 inch to 0.2 mm', () => {
    expect(25.4 * MODEL_SCALE).toBeCloseTo(0.2);
    const plan = newPlan();
    plan.elements.push(newElement('launch-tower', [o]));
    plan.elements.push(newElement('gse-panel', [destination(o, 90, 20)]));
    plan.elements.push(newElement('launch-control-point', [destination(o, 90, 300)]));
    const m = buildModel(plan);
    // 20 m apart → 157.5 mm, + 10 mm margin + footprint half-widths (1.5 m and 0.5 m)
    expect(m.widthMm).toBeCloseTo(157.48 + 10 + 2 * 7.874, 0);
    expect(m.included).toBe(2);
    expect(m.skipped).toBe(1);
  });
});
