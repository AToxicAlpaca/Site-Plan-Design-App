import { analyze, anchorOf, dimensions, referenceElement, zonesFor } from '../domain/analysis';
import { traitsOf, typeOf } from '../domain/catalog';
import { equipmentList, inventory } from '../domain/equipment';
import { compass } from '../domain/geo';
import { activityName, PHASES, ppeName, roleName } from '../domain/personnel';
import { describeSite } from '../domain/sites';
import type { SitePlan } from '../domain/types';
import { fmtBearing, fmtLatLng, fmtM, today } from '../format';
import { C } from '../styles/palette';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Printable site plan report. Open it and print to PDF for the Launch Canada submission. */
export function buildReport(plan: SitePlan, imageDataUrl: string | null): string {
  const a = analyze(plan);
  const site = describeSite(plan.origin);
  const ref = referenceElement(plan);
  const dims = new Map(dimensions(plan).map((d) => [d.elementId, d]));
  const byId = new Map(plan.elements.map((e) => [e.id, e]));
  const where = (id: string) => {
    if (ref?.id === id) return 'Reference pad';
    const d = dims.get(id);
    return d ? `${fmtM(d.distanceM)} ${compass(d.bearingDeg)} (${fmtBearing(d.bearingDeg)})` : '';
  };
  const date = today();
  const terrain = plan.elements.filter((e) => typeOf(e.type).traits.terrain);
  const occupied = plan.elements.filter((e) => traitsOf(e).occupied);
  const sev = { warning: 'WARNING', caution: 'CAUTION', info: 'ADVISORY', nominal: 'NOMINAL' };

  const zonesRows = plan.elements.flatMap((e) =>
    zonesFor(e).map(
      (z) => `<tr><td>${esc(e.label)}</td><td>${esc(z.label)}${z.detail ? `<br><small>${esc(z.detail)}</small>` : ''}</td><td class="n">${fmtM(z.radiusM)}</td><td><small>${esc(z.source)}</small></td></tr>`,
    ),
  );

  return `<!DOCTYPE html>
<html lang="en-CA"><head><meta charset="utf-8">
<title>${esc(plan.name)} — site plan</title>
<style>
  @page { size: letter; margin: 16mm; }
  body { font-family: "IBM Plex Sans", "Segoe UI", Arial, sans-serif; color: ${C.neutral1000}; background: ${C.neutral0}; font-size: 10.5pt; line-height: 1.45; max-width: 190mm; margin: 0 auto; padding: 12mm 0; }
  h1, h2, h3 { font-family: Tomorrow, "Arial Narrow", Arial, sans-serif; font-weight: 600; }
  h1 { font-size: 22pt; margin: 0 0 2mm; }
  h2 { font-size: 13pt; margin: 8mm 0 2mm; border-bottom: 1px solid ${C.neutral1000}; padding-bottom: 1mm; break-after: avoid; }
  .meta { color: ${C.neutral700}; }
  table { width: 100%; border-collapse: collapse; margin: 2mm 0; break-inside: auto; }
  th { text-align: left; font-family: Tomorrow, Arial, sans-serif; font-size: 8pt; letter-spacing: .08em; text-transform: uppercase; border-bottom: 1px solid ${C.neutral1000}; padding: 1mm 1.5mm; }
  td { border-bottom: 1px solid ${C.neutral200}; padding: 1mm 1.5mm; vertical-align: top; }
  td.n { text-align: right; font-family: "IBM Plex Mono", monospace; white-space: nowrap; }
  tr { break-inside: avoid; }
  small { color: ${C.neutral600}; }
  img { width: 100%; border: 1px solid ${C.neutral1000}; }
  .warning { color: ${C.statusLightWarning}; font-weight: 600; }
  .caution { color: ${C.statusLightCaution}; font-weight: 600; }
  .info { color: ${C.statusLightInfo}; font-weight: 600; }
  .note { border-left: 3px solid ${C.statusLightInfo}; padding: 1mm 3mm; background: ${C.neutral50}; }
  .print { position: fixed; top: 8px; right: 8px; font: 600 12pt Tomorrow, Arial; padding: 8px 16px; background: ${C.neutral1000}; color: ${C.neutral0}; border: 0; cursor: pointer; }
  @media print { .print { display: none; } }
</style></head><body>
<button class="print" onclick="window.print()">Print or save as PDF</button>
<p class="meta">SITE PLAN · ${esc(site.name)}</p>
<h1>${esc(plan.name)}</h1>
<p class="meta">${plan.teamNumber ? `Team ${esc(plan.teamNumber)} · ` : ''}Generated ${date} · ${a.counts.warning} warnings, ${a.counts.caution} cautions</p>
<p>${esc(site.location)}. All dimensions are measured from <strong>${esc(ref?.label ?? '[place a launch pad]')}</strong>${ref ? ` at ${fmtLatLng(anchorOf(ref))}` : ''}. Bearings are degrees true.</p>

${imageDataUrl ? `<h2>1. Site schematic</h2><img src="${imageDataUrl}" alt="Site schematic of ${esc(plan.name)} with hazard zones">` : '<h2>1. Site schematic</h2><p class="note">Map image not available.</p>'}

<h2>2. Safety checks</h2>
${a.checks.length ? `<table><thead><tr><th>Status</th><th>Area</th><th>Finding</th><th>Source</th></tr></thead><tbody>${a.checks.map((c) => `<tr><td class="${c.severity}">${sev[c.severity]}</td><td>${esc(c.area)}</td><td>${esc(c.message)}</td><td><small>${esc(c.source)}</small></td></tr>`).join('')}</tbody></table>` : '<p>No findings.</p>'}

<h2>3. Safety clear zones</h2>
<p>Personnel distances follow the Tripoli Safe Distance Table. Clear zones for pressure vessels and SRAD propulsion use FAA 437.53-1 (1.0\u00a0psi overpressure, D = 45\u00a0ft/lb<sup>1/3</sup>; hazardous fragment distance for TNT equivalent ≥ 100\u00a0lb), as required by DTEG R12.2.4, with the team's own fragment distance below that. Stored gas energy uses the Brode equation.</p>
<table><thead><tr><th>Source</th><th>Zone</th><th style="text-align:right">Radius</th><th>Rule</th></tr></thead><tbody>${zonesRows.join('') || '<tr><td colspan="4">No zones.</td></tr>'}</tbody></table>

<h2>4. Element schedule</h2>
<table><thead><tr><th>Element</th><th>Type</th><th style="text-align:right">Qty</th><th>Position from pad</th><th>Size</th><th>Notes</th></tr></thead><tbody>
${plan.elements.map((e) => { const t = typeOf(e.type); return `<tr><td>${esc(e.label)}</td><td>${esc(t.name)}</td><td class="n">${e.quantity}</td><td class="n">${esc(where(e.id))}</td><td class="n">${t.geometry === 'point' ? `${e.width} × ${e.length}\u00a0m, ${e.rotation}°` : t.geometry}</td><td>${esc(e.notes)}</td></tr>`; }).join('')}
</tbody></table>

<h2>5. Energetics, gases and inventory</h2>
<table><thead><tr><th>Category</th><th>Label</th><th style="text-align:right">Qty</th><th>Amount</th><th>Position from pad</th></tr></thead><tbody>
${inventory(plan).map((r) => `<tr><td>${esc(r.category)}</td><td>${esc(r.label)}</td><td class="n">${r.quantity}</td><td>${esc(r.amount) || (r.needsAmount ? '<span class="caution">MISSING</span>' : '—')}</td><td class="n">${esc(where(r.elementId))}</td></tr>`).join('') || '<tr><td colspan="5">Nothing itemized.</td></tr>'}
</tbody></table>

<h2>6. Safety equipment</h2>
<table><thead><tr><th>Item</th><th style="text-align:right">Need</th><th style="text-align:right">Have</th><th>Rule</th></tr></thead><tbody>
${equipmentList(plan).map((l) => `<tr><td>${esc(l.name)}${l.level === 'recommended' ? ' <small>(recommended)</small>' : ''}</td><td class="n">${l.required || '—'}</td><td class="n">${l.tracking === 'bring' ? 'pack' : l.have}</td><td><small>${esc(l.source)}</small></td></tr>`).join('')}
</tbody></table>

<h2>7. Terrain features</h2>
${terrain.length ? `<table><thead><tr><th>Feature</th><th>Type</th><th>Size</th><th>Construction without heavy equipment</th></tr></thead><tbody>${terrain.map((e) => `<tr><td>${esc(e.label)}</td><td>${esc(typeOf(e.type).name)}</td><td class="n">${e.params.sizeM ? `${esc(e.params.sizeM)}\u00a0m` : ''}</td><td>${esc(e.params.method) || '<span class="caution">MISSING</span>'}</td></tr>`).join('')}</tbody></table>` : '<p>No terrain features required.</p>'}

<h2>8. Personnel areas</h2>
${occupied.length ? `<table><thead><tr><th>Area</th><th>Position from pad</th><th>Structures and gear</th><th style="text-align:right">People</th></tr></thead><tbody>${occupied.map((e) => `<tr><td>${esc(e.label)}</td><td class="n">${esc(where(e.id))}</td><td>${esc(e.params.structures)}</td><td class="n">${esc(e.params.capacity ?? '')}</td></tr>`).join('')}</tbody></table>` : '<p>No personnel areas placed.</p>'}

<h2>9. Personnel plan</h2>
${plan.personnel.length ? `<table><thead><tr><th>Name</th><th>Role</th><th>Activities</th><th>PPE</th>${PHASES.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${plan.personnel.map((p) => `<tr><td>${esc(p.name)}${p.redFlagCrew ? '<br><small>Red flag crew</small>' : ''}</td><td>${esc(roleName(p.role))}</td><td>${p.activities.map((x) => esc(activityName(x))).join('<br>')}</td><td>${p.ppe.map((x) => esc(ppeName(x))).join('<br>')}</td>${PHASES.map((ph) => `<td>${esc(byId.get(p.stations[ph.id])?.label ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p>No personnel entered.</p>'}

<h2>10. Method and limits</h2>
<p class="note">This plan was prepared with the Arbalest Rocketry site plan tool. Distances are computed from the values the team entered and the rules cited in each row. The Launch Director or RSO may require greater distances (Tripoli USC §8-2). Satellite imagery may be out of date; confirm terrain on site. The exact Advanced pad position comes from Launch Canada.</p>
</body></html>`;
}
