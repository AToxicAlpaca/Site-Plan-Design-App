import { Crosshair } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { parseCoordinates } from '../domain/coords';
import { presetAt, SITES } from '../domain/sites';
import type { LatLng, SitePlan } from '../domain/types';
import { fmtLatLng } from '../format';
import { usePlan } from '../state/store';

export function OriginControl({ plan, mapCentre, onGo }: { plan: SitePlan; mapCentre: () => LatLng | null; onGo: (p: LatLng) => void }) {
  const { dispatch } = usePlan();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [moveAll, setMoveAll] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const parsed = parseCoordinates(text);
  const preset = presetAt(plan.origin);
  const hasElements = plan.elements.length > 0;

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

  const apply = (p: LatLng, siteId = 'custom') => {
    dispatch({ type: 'move-origin', origin: p, moveElements: hasElements && moveAll });
    dispatch({ type: 'meta', patch: { siteId } });
    onGo(p);
    setOpen(false);
    setText('');
  };

  return (
    <div className="menu origin" ref={root}>
      <button className="origin-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Set the site origin">
        <Crosshair size={16} aria-hidden="true" />
        <span className="origin-text">
          <span className="label">{preset ? preset.name : 'Origin'}</span>
          <span className="value">{fmtLatLng(plan.origin)}</span>
        </span>
      </button>
      {open && (
        <div className="menu-list origin-panel" role="dialog" aria-label="Site origin">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (parsed) apply(parsed);
            }}
          >
            <label className="field" htmlFor="origin-input">
              <span>Coordinates</span>
              <input id="origin-input" autoFocus value={text} placeholder="47.991081, -81.851242" onChange={(e) => setText(e.target.value)} aria-describedby="origin-help" />
              <span className="help" id="origin-help">
                In Google Maps, right-click your area and click the coordinates at the top of the menu to copy them. Degrees-minutes-seconds and Maps links work too.
              </span>
            </label>
            {text && (
              <p className={parsed ? 'value' : 'error-text'} role="status">
                {parsed ? fmtLatLng(parsed) : 'Can’t read that. Try decimal degrees, for example 47.991081, -81.851242.'}
              </p>
            )}
            {hasElements && (
              <label className="check-row">
                <input type="checkbox" checked={moveAll} onChange={(e) => setMoveAll(e.target.checked)} />
                <span>Move my {plan.elements.length} placed elements with it</span>
              </label>
            )}
            <div className="row" style={{ marginTop: 8 }}>
              <button type="submit" className="primary" disabled={!parsed}>
                Set origin
              </button>
              <button
                type="button"
                onClick={() => {
                  const c = mapCentre();
                  if (c) apply(c);
                }}
              >
                Use map centre
              </button>
              <button type="button" className="quiet" onClick={() => { onGo(plan.origin); setOpen(false); }}>
                Go to origin
              </button>
            </div>
          </form>
          <hr />
          <span className="label">Known sites</span>
          {SITES.map((s) => (
            <button key={s.id} type="button" onClick={() => apply(s.centre, s.id)}>
              {s.name}
              <span className="muted"> · {fmtLatLng(s.centre)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
