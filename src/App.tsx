import type L from 'leaflet';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Redo2, Sun, Undo2 } from 'lucide-react';
import { ChecksPanel, StatusSummary } from './components/ChecksPanel';
import { Collapsible } from './components/Collapsible';
import { OriginControl } from './components/OriginControl';
import { SidePanel } from './components/SidePanel';
import { EquipmentPanel } from './components/EquipmentPanel';
import { ExportMenu } from './components/ExportMenu';
import { ImageryControl } from './components/ImageryControl';
import { OverlayDialog } from './components/OverlayDialog';
import { Inspector } from './components/Inspector';
import { Legend } from './components/Legend';
import { Palette } from './components/Palette';
import { PersonnelPanel } from './components/PersonnelPanel';
import { analyze, anchorOf, referenceElement, type ZoneKind } from './domain/analysis';
import { typeOf } from './domain/catalog';
import { bearing, compass, distance } from './domain/geo';
import { newElement } from './domain/plan';
import { describeSite } from './domain/sites';
import type { ElementTypeId, LatLng } from './domain/types';
import { fmtBearing, fmtLatLng, fmtM } from './format';
import { MapView } from './map/MapView';
import { DEFAULT_VISIBLE_ZONES } from './map/style';
import { reduceMotion } from './map/motion';
import { useImagery } from './map/useImagery';
import { fitImage } from './map/overlay';
import { useOverlay } from './map/useOverlay';
import { usePlan } from './state/store';

type Tab = 'elements' | 'personnel' | 'equipment';

export default function App() {
  const { state, dispatch } = usePlan();
  const plan = state.plan;
  const analysis = useMemo(() => analyze(plan), [plan]);
  const [tab, setTab] = useState<Tab>('elements');
  const [selectedId, setSelectedId] = useState('');
  const [placing, setPlacing] = useState<ElementTypeId | null>(null);
  const [draft, setDraft] = useState<LatLng[]>([]);
  const [visibleZones, setVisibleZones] = useState<ZoneKind[]>(DEFAULT_VISIBLE_ZONES);
  const [showLabels, setShowLabels] = useState(true);
  const [cursor, setCursor] = useState<LatLng | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const imagery = useImagery(map);
  const overlay = useOverlay();
  const [aligning, setAligning] = useState(false);
  const [layout, setLayout] = useState(() => {
    const d = { left: 300, right: 360, leftCollapsed: false, rightCollapsed: false };
    try {
      return { ...d, ...JSON.parse(localStorage.getItem('layout') ?? '{}') };
    } catch {
      return d;
    }
  });
  const setLayoutPart = (patch: Partial<typeof layout>) =>
    setLayout((l: typeof layout) => {
      const next = { ...l, ...patch };
      localStorage.setItem('layout', JSON.stringify(next));
      return next;
    });
  // Leaflet needs to re-measure when the side panels change size.
  useEffect(() => {
    map?.invalidateSize();
  }, [map, layout]);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('theme') === 'light' ? 'light' : 'dark'));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  const selected = plan.elements.find((e) => e.id === selectedId);
  const ref = referenceElement(plan);
  const site = describeSite(plan.origin);

  const finishDraft = useCallback(() => {
    if (!placing) return;
    const g = typeOf(placing).geometry;
    const min = g === 'line' ? 2 : 3;
    if (draft.length >= min) {
      const el = newElement(placing, draft, plan.elements);
      dispatch({ type: 'add-element', element: el });
      setSelectedId(el.id);
    }
    setDraft([]);
    setPlacing(null);
  }, [placing, draft, plan.elements, dispatch]);

  const onMapClick = useCallback(
    (p: LatLng) => {
      if (!placing) {
        setSelectedId('');
        return;
      }
      const t = typeOf(placing);
      if (t.geometry === 'point') {
        const el = newElement(placing, [p], plan.elements);
        dispatch({ type: 'add-element', element: el });
        setSelectedId(el.id);
        setPlacing(null);
        setTab('elements');
      } else {
        setDraft((d) => [...d, p]);
      }
    },
    [placing, plan.elements, dispatch],
  );

  // Double-click adds its own two clicks first; drop the duplicate point it leaves.
  const onMapDoubleClick = useCallback(() => {
    if (!placing || typeOf(placing).geometry === 'point') return;
    setDraft((d) => d.slice(0, -1));
    setTimeout(() => document.dispatchEvent(new CustomEvent('finish-draft')), 0);
  }, [placing]);

  useEffect(() => {
    const f = () => finishDraft();
    document.addEventListener('finish-draft', f);
    return () => document.removeEventListener('finish-draft', f);
  }, [finishDraft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select');
      if (e.key === 'Escape' && placing) {
        setPlacing(null);
        setDraft([]);
      } else if (e.key === 'Enter' && placing && !typing) {
        finishDraft();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) {
        e.preventDefault();
        dispatch({ type: 'redo' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [placing, finishDraft, dispatch]);

  const select = (id: string) => {
    setSelectedId(id);
    setTab('elements');
    const e = plan.elements.find((x) => x.id === id);
    if (e && map) {
      const c = anchorOf(e);
      if (!map.getBounds().contains([c.lat, c.lng])) map.panTo([c.lat, c.lng], { animate: !reduceMotion() });
    }
  };

  const placingType = placing ? typeOf(placing) : null;
  const cursorInfo = cursor && ref ? `${fmtM(distance(anchorOf(ref), cursor))} ${compass(bearing(anchorOf(ref), cursor))} (${fmtBearing(bearing(anchorOf(ref), cursor))}) from ${ref.label}` : '';

  return (
    <div
      className="app"
      style={{
        ['--left-w' as string]: layout.leftCollapsed ? '44px' : `${layout.left}px`,
        ['--right-w' as string]: layout.rightCollapsed ? '44px' : `${layout.right}px`,
      }}
    >
      <a className="skip-link" href="#map">
        Skip to map
      </a>
      <a className="skip-link" href="#side-right">
        Skip to safety checks
      </a>
      <header className="topbar">
        {/* Operational tools show only the mono-white roundel (APP-01, COL-06); until it exists, the team name is set as text. */}
        <div className="brand">
          <span className="label">Arbalest Rocketry</span>
          <h1>Site plan</h1>
        </div>
        <div className="plan-name">
          <label className="sr-only" htmlFor="plan-name">
            Plan name
          </label>
          <input id="plan-name" value={plan.name} onChange={(e) => dispatch({ type: 'meta', patch: { name: e.target.value } })} />
          <label htmlFor="team" className="label">
            Team
          </label>
          <input id="team" style={{ width: 64 }} value={plan.teamNumber} placeholder="No." onChange={(e) => dispatch({ type: 'meta', patch: { teamNumber: e.target.value } })} />
        </div>
        <OriginControl
          plan={plan}
          mapCentre={() => {
            const c = map?.getCenter();
            return c ? { lat: c.lat, lng: c.lng } : null;
          }}
          onGo={(p) => map?.setView([p.lat, p.lng], Math.max(map.getZoom(), 17), { animate: !reduceMotion() })}
        />
        <div className="spacer" />
        <StatusSummary analysis={analysis} />
        <div className="icon-group">
          <button className="icon-button" onClick={() => dispatch({ type: 'undo' })} disabled={!state.past.length} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 size={18} aria-hidden="true" />
          </button>
          <button className="icon-button" onClick={() => dispatch({ type: 'redo' })} disabled={!state.future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 size={18} aria-hidden="true" />
          </button>
          <button className="icon-button" aria-pressed={theme === 'light'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Daylight mode" title={theme === 'light' ? 'Switch to dark mode' : 'Daylight mode: high contrast for outdoor use'}>
            {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          </button>
        </div>
        <ExportMenu plan={plan} analysis={analysis} map={map} tiles={imagery.tiles} overlay={overlay.view} visibleZones={visibleZones} showLabels={showLabels} onMessage={setMessage} />
      </header>

      <SidePanel side="left" label="Plan tools" width={layout.left} collapsed={layout.leftCollapsed} onWidth={(w) => setLayoutPart({ left: w })} onCollapsed={(c) => setLayoutPart({ leftCollapsed: c })}>
        <div className="tabs" role="tablist">
          {(['elements', 'personnel', 'equipment'] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t === 'elements' ? 'Elements' : t === 'personnel' ? 'People' : 'Equipment'}
            </button>
          ))}
        </div>
        {tab === 'elements' && <Palette plan={plan} placing={placing} onPick={(t) => { setPlacing(t); setDraft([]); }} />}
        {tab === 'personnel' && <PersonnelPanel plan={plan} />}
        {tab === 'equipment' && <EquipmentPanel plan={plan} onSelect={select} />}
      </SidePanel>

      <main className="map-wrap" id="main">
        <MapView
          plan={plan}
          analysis={analysis}
          tiles={imagery.tiles}
          overlay={overlay.view}
          selectedId={selectedId}
          placing={placing}
          draft={draft}
          visibleZones={visibleZones}
          showLabels={showLabels}
          onMapClick={onMapClick}
          onMapDoubleClick={onMapDoubleClick}
          onSelect={select}
          onMove={(id, points) => dispatch({ type: 'update-element', id, patch: { points } })}
          onCursor={setCursor}
          onReady={({ map }) => setMap(map)}
        />
        {placingType && (
          <div className="map-hint" role="status">
            <span>
              {placingType.geometry === 'point'
                ? `Click the map to place ${placingType.name.toLowerCase()}.`
                : `Click to add points (${draft.length} so far). Double-click or press Enter to finish.`}
            </span>
            {placingType.geometry !== 'point' && (
              <button onClick={finishDraft} disabled={draft.length < (placingType.geometry === 'line' ? 2 : 3)}>
                Finish
              </button>
            )}
            <button className="quiet" onClick={() => { setPlacing(null); setDraft([]); }}>
              Cancel
            </button>
          </div>
        )}
        {message && (
          <div className={`map-hint notice${message.error ? ' error' : ''}`} role="alert" style={{ top: placingType ? 64 : 12 }}>
            <span>{message.text}</span>
            <button className="quiet" onClick={() => setMessage(null)}>
              Dismiss
            </button>
          </div>
        )}
        <ImageryControl imagery={imagery} overlay={overlay} onAlign={() => setAligning(true)} />
        <Legend
          analysis={analysis}
          visible={visibleZones}
          onToggle={(k) => setVisibleZones((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))}
          showLabels={showLabels}
          onLabels={setShowLabels}
        />
        <div className="map-readout" aria-live="off">
          {cursor ? (
            <>
              <div>{fmtLatLng(cursor)}</div>
              {cursorInfo && <div>{cursorInfo}</div>}
            </>
          ) : (
            <div className="readout-name">{site.name}</div>
          )}
        </div>
      </main>

      <SidePanel side="right" id="side-right" label="Details and checks" width={layout.right} collapsed={layout.rightCollapsed} onWidth={(w) => setLayoutPart({ right: w })} onCollapsed={(c) => setLayoutPart({ rightCollapsed: c })}>
        {selected ? (
          <Inspector key={selected.id} plan={plan} element={selected} onClose={() => setSelectedId('')} />
        ) : (
          <Collapsible id="site" title={site.name} defaultOpen={plan.elements.length === 0}>
            <p className="muted" style={{ marginTop: 0 }}>{site.location}.</p>
            <p className="notice">{site.note}</p>
            <p className="muted">
              Select an element on the map to edit it. Dimensions are measured from{' '}
              <strong>{ref ? ref.label : 'the first launch tower, pad or test stand you place'}</strong>.
            </p>
          </Collapsible>
        )}
        <ChecksPanel analysis={analysis} onSelect={select} />
      </SidePanel>
      {aligning && (
        <OverlayDialog
          initial={overlay.image}
          onClose={() => setAligning(false)}
          onSave={(img) => {
            overlay.save(img);
            setAligning(false);
            const r = fitImage(img.width, img.height, img.a, img.b);
            if (r.ok) map?.fitBounds(r.fit.bounds, { maxZoom: 19, animate: !reduceMotion() });
          }}
        />
      )}
    </div>
  );
}
