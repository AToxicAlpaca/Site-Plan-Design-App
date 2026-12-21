import type L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { Analysis, ZoneKind } from '../domain/analysis';
import { newPlan, parsePlan } from '../domain/plan';
import type { SitePlan } from '../domain/types';
import { elementsCsv, inventoryCsv, toGeoJSON } from '../export/data';
import { renderPlan } from '../export/render';
import type { TileSpec } from '../map/imagery';
import type { OverlayView } from '../map/useOverlay';
import { buildReport } from '../export/report';
import { buildModel, MODEL_RADIUS_M, toAsciiStl } from '../export/stl';
import { download, slug, today } from '../format';
import { usePlan } from '../state/store';

export function ExportMenu({
  plan,
  analysis,
  map,
  tiles,
  overlay,
  visibleZones,
  showLabels,
  onMessage,
}: {
  plan: SitePlan;
  analysis: Analysis;
  map: L.Map | null;
  tiles: TileSpec | null;
  overlay: OverlayView | null;
  visibleZones: ZoneKind[];
  showLabels: boolean;
  onMessage: (m: { text: string; error?: boolean } | null) => void;
}) {
  const { dispatch } = usePlan();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // File names: ISO date first, lowercase, hyphens (style guide, Writing mechanics).
  const base = `${today()}_${slug(`${plan.teamNumber ? `team-${plan.teamNumber}-` : ''}${plan.name}`)}`;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  async function image() {
    if (!map) return null;
    const r = await renderPlan(map, plan, analysis, { visibleZones, showLabels, tiles, overlay });
    const notes: Partial<Record<typeof r.imagery, string>> = {
      blocked: 'The imagery service did not allow export, so the image shows the plan on a plain background.',
      none: 'The imagery service sent nothing for this view, so the image shows the plan on a plain background.',
      excluded: 'Google’s terms don’t allow exporting its imagery, so the image shows the plan on a plain background. Switch to Ontario, Sentinel-2 or Esri imagery to include it.',
    };
    const note = notes[r.imagery];
    if (note) onMessage({ text: note });
    return r.canvas;
  }

  const run = (label: string, fn: () => Promise<void> | void) => async () => {
    setOpen(false);
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      onMessage({ text: `${label} failed: ${(err as Error).message}`, error: true });
    } finally {
      setBusy('');
    }
  };

  const items: ([string, () => Promise<void> | void] | null)[] = [
    ['Download map image (PNG)', async () => {
      const c = await image();
      if (!c) return;
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
      if (blob) download(`${base}.png`, blob, 'image/png');
    }],
    ['Open printable report', async () => {
      const w = window.open('', '_blank');
      const c = await image();
      const html = buildReport(plan, c ? c.toDataURL('image/png') : null);
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
      } else download(`${base}-report.html`, html, 'text/html');
    }],
    null,
    ['Download site plan file (JSON)', () => download(`${base}.siteplan.json`, JSON.stringify(plan, null, 2), 'application/json')],
    ['Download GeoJSON (Google Earth, QGIS)', () => download(`${base}.geojson`, JSON.stringify(toGeoJSON(plan), null, 2), 'application/geo+json')],
    ['Download inventory (CSV)', () => download(`${base}-inventory.csv`, inventoryCsv(plan), 'text/csv')],
    ['Download element schedule (CSV)', () => download(`${base}-elements.csv`, elementsCsv(plan), 'text/csv')],
    ['Download sand-table model (STL, 1\u00a0in : 0.2\u00a0mm)', () => {
      const m = buildModel(plan);
      download(`${base}-sand-model.stl`, toAsciiStl(base, m.tris), 'model/stl');
      onMessage({ text: `Model is ${m.widthMm.toFixed(0)} × ${m.depthMm.toFixed(0)}\u00a0mm with the ${m.included} elements within ${MODEL_RADIUS_M}\u00a0m of the pad${m.skipped ? ` (${m.skipped} farther away left out)` : ''}. Add your team number to it before submitting.` });
    }],
    null,
    ['Open a site plan file…', () => file.current?.click()],
    ['Start a new plan', () => {
      if (window.confirm('Start a new plan? The current plan stays recoverable with Undo until you reload.')) dispatch({ type: 'load', plan: newPlan() });
    }],
  ];

  return (
    <div className="menu" ref={root}>
      <button className="primary" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)} disabled={Boolean(busy)}>
        {busy ? `${busy}…` : 'Export and files'}
      </button>
      {open && (
        <div className="menu-list" role="menu">
          {items.map((it, i) =>
            it ? (
              <button key={it[0]} role="menuitem" onClick={run(it[0], it[1])}>
                {it[0]}
              </button>
            ) : (
              <hr key={i} />
            ),
          )}
        </div>
      )}
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            dispatch({ type: 'load', plan: parsePlan(await f.text()) });
            onMessage({ text: `Opened ${f.name}.` });
          } catch (err) {
            onMessage({ text: (err as Error).message, error: true });
          }
        }}
      />
    </div>
  );
}
