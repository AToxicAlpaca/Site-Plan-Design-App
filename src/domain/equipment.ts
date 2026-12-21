import { traitsOf, typeOf } from './catalog';
import { PPE, requiredPpe } from './personnel';
import { SOURCES } from './rules';
import type { SitePlan } from './types';

export interface EquipmentLine {
  id: string;
  name: string;
  required: number;
  have: number;
  /** 'placed' = on the map, 'issued' = given to people, 'bring' = not tracked, listed to pack. */
  tracking: 'placed' | 'issued' | 'bring';
  level: 'required' | 'recommended';
  source: string;
}

const sumQty = (plan: SitePlan, type: string) =>
  plan.elements.filter((e) => e.type === type).reduce((s, e) => s + (e.quantity || 1), 0);

/** Safety equipment the plan calls for, derived from elements, activities and the documents. */
export function equipmentList(plan: SitePlan): EquipmentLine[] {
  const hasLaunch = plan.elements.some((e) => traitsOf(e).launchSource);
  const hasPyro = hasLaunch || plan.elements.some((e) => traitsOf(e).pyro);
  const hasHazard = plan.elements.some((e) => {
    const t = traitsOf(e);
    return t.pressureVessel || t.pyro || t.launchSource;
  });
  const lines: EquipmentLine[] = [
    { id: 'fire-extinguisher', name: 'Fire extinguisher', required: hasPyro ? 1 : 0, have: sumQty(plan, 'fire-extinguisher'), tracking: 'placed', level: 'required', source: SOURCES.dtegExtinguisher },
    { id: 'first-aid-kit', name: 'First aid kit', required: 1, have: sumQty(plan, 'first-aid-kit'), tracking: 'placed', level: 'recommended', source: SOURCES.rrSitePlan },
    { id: 'fire-blanket', name: 'Fire blanket', required: hasPyro ? 1 : 0, have: sumQty(plan, 'fire-blanket'), tracking: 'placed', level: 'recommended', source: SOURCES.rrSitePlan },
    { id: 'water-supply', name: 'Water tank or pump', required: 0, have: sumQty(plan, 'water-supply'), tracking: 'placed', level: 'recommended', source: SOURCES.rrSitePlan },
    { id: 'shovel', name: 'Shovels', required: hasPyro ? 1 : 0, have: sumQty(plan, 'shovel'), tracking: 'placed', level: 'recommended', source: SOURCES.rrSitePlan },
  ];
  // Personal protective equipment from assigned activities.
  for (const item of PPE) {
    const need = plan.personnel.filter((p) => requiredPpe(p.activities).includes(item.id)).length;
    const issued = plan.personnel.filter((p) => p.ppe.includes(item.id)).length;
    if (need || issued) lines.push({ id: item.id, name: item.name, required: need, have: issued, tracking: 'issued', level: 'required', source: item.source });
  }
  if (hasHazard)
    lines.push({ id: 'pennants', name: 'Pennants for paddock hazard flagging', required: 1, have: 0, tracking: 'bring', level: 'required', source: SOURCES.supPennants });
  return lines;
}

export interface InventoryRow {
  category: string;
  item: string;
  label: string;
  quantity: number;
  amount: string;
  /** Amount must be given for this row (energetics, gases, fuels, anchors). */
  needsAmount: boolean;
  elementId: string;
}

/** Itemized energetics, pressurized gases, safety gear and anchors (R&R §5.9). */
export function inventory(plan: SitePlan): InventoryRow[] {
  const rows: InventoryRow[] = [];
  for (const e of plan.elements) {
    const t = { ...typeOf(e.type), traits: traitsOf(e) };
    const p = e.params;
    let category = '';
    let amount = '';
    if (t.traits.pressureVessel) {
      category = e.type === 'oxidizer-cylinder' ? 'Oxidizer' : 'Compressed gas';
      amount = [p.gas, p.volumeL ? `${p.volumeL}\u00a0L` : '', p.pressureMPa ? `${p.pressureMPa}\u00a0MPa` : '', p.contentsKg ? `${p.contentsKg}\u00a0kg` : ''].filter(Boolean).join(', ');
    } else if (e.type === 'fuel-storage') {
      category = 'Fuel';
      amount = [p.fuel, p.volumeL ? `${p.volumeL}\u00a0L` : ''].filter(Boolean).join(', ');
    } else if (e.type === 'generator') {
      category = 'Generator';
      amount = [p.fuel, p.fuelL ? `${p.fuelL}\u00a0L fuel` : '', p.powerKw ? `${p.powerKw}\u00a0kW` : ''].filter(Boolean).join(', ');
    } else if (t.traits.pyro) {
      category = 'Pyrotechnics';
      amount = [p.contents, p.massG ? `${p.massG}\u00a0g` : ''].filter(Boolean).join(', ');
    } else if (t.traits.launchSource && Number(p.propellantKg) > 0) {
      category = 'Propellant (on vehicle)';
      amount = `${p.propellantKg}\u00a0kg, ${p.impulseNs ?? '?'}\u00a0N·s`;
    } else if (t.traits.safetyGear) {
      category = 'Safety gear';
      amount = String(p.spec ?? '');
    } else if (typeOf(e.type).category === 'other' && t.traits.energetic) {
      category = 'Other hazardous';
      amount = [p.description, p.amount].filter(Boolean).join(', ');
    } else if (e.type === 'anchor-point') {
      category = 'Anchoring';
      amount = [p.anchorType, p.size].filter(Boolean).join(', ');
    } else continue;
    rows.push({ category, item: t.name, label: e.label, quantity: e.quantity, amount, needsAmount: category !== 'Safety gear', elementId: e.id });
  }
  const order = ['Propellant (on vehicle)', 'Oxidizer', 'Compressed gas', 'Fuel', 'Pyrotechnics', 'Generator', 'Other hazardous', 'Anchoring', 'Safety gear'];
  return rows.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
}
