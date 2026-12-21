import { ImagePlus, Layers } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IMAGERY, imageryById } from '../map/imagery';
import type { ImageryState } from '../map/useImagery';
import type { OverlayState } from '../map/useOverlay';

const KEY_HELP = 'https://developers.google.com/maps/documentation/tile/get-api-key';

export function ImageryControl({ imagery, overlay, onAlign }: { imagery: ImageryState; overlay: OverlayState; onAlign: () => void }) {
  const [open, setOpen] = useState(false);
  const [keyText, setKeyText] = useState(imagery.googleKey);
  const root = useRef<HTMLDivElement>(null);
  const current = imageryById(imagery.id);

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

  const googleStatus = {
    'no-key': 'Add a key to show Google imagery. Showing Esri until then.',
    loading: 'Connecting to Google…',
    ready: 'Google imagery is on.',
    error: `Google refused the key: ${imagery.googleError} Showing Esri until it works.`,
  }[imagery.googleState];

  return (
    <div className="menu map-imagery" ref={root}>
      <button className="origin-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Choose the satellite imagery">
        <Layers size={16} aria-hidden="true" />
        <span className="origin-text">
          <span className="label">Imagery</span>
          <span className="value">
            {imagery.fallback ? 'Esri (Google not set up)' : current.short}
            {overlay.view ? ' + your image' : ''}
          </span>
        </span>
      </button>
      {open && (
        <div className="menu-list imagery-panel" role="dialog" aria-label="Imagery">
          <fieldset>
            <legend className="label">Imagery</legend>
            {IMAGERY.map((s) => (
              <label key={s.id} className={`imagery-option${s.id === imagery.id ? ' selected' : ''}`}>
                <input type="radio" name="imagery" value={s.id} checked={s.id === imagery.id} onChange={() => imagery.setId(s.id)} />
                <span>
                  <span className="name">{s.name}</span>
                  <span className="detail">{s.detail}</span>
                  {s.id === imagery.id && <span className="note">{s.note}</span>}
                </span>
              </label>
            ))}
          </fieldset>
          {imagery.id === 'google' && (
            <form
              className="google-key"
              onSubmit={(e) => {
                e.preventDefault();
                imagery.setGoogleKey(keyText);
              }}
            >
              <label className="field" htmlFor="google-key">
                <span>Google Maps Platform API key</span>
                <input id="google-key" type="password" autoComplete="off" spellCheck={false} value={keyText} onChange={(e) => setKeyText(e.target.value)} aria-describedby="google-key-help" />
                <span className="help" id="google-key-help">
                  Turn on the Map Tiles API for the key. It stays in this browser only and is never saved in plan files.{' '}
                  <a href={KEY_HELP} target="_blank" rel="noopener noreferrer">
                    How to get a key
                  </a>
                </span>
              </label>
              <div className="row">
                <button type="submit" className="primary" disabled={!keyText.trim()}>
                  {imagery.googleState === 'error' && keyText.trim() === imagery.googleKey ? 'Try again' : 'Use key'}
                </button>
                {imagery.googleKey && (
                  <button type="button" onClick={() => { setKeyText(''); imagery.setGoogleKey(''); }}>
                    Forget key
                  </button>
                )}
              </div>
              <p className={imagery.googleState === 'error' ? 'error-text' : 'muted'} role="status">
                {googleStatus}
              </p>
            </form>
          )}
          <div className="own-image">
            <span className="label">Your own image</span>
            {overlay.image ? (
              <>
                <label className="check-row">
                  <input type="checkbox" checked={overlay.image.visible} onChange={(e) => overlay.update({ visible: e.target.checked })} />
                  <span>Show {overlay.image.name || 'image'}</span>
                </label>
                <label className="field" htmlFor="overlay-opacity" style={{ marginBottom: 0 }}>
                  <span>Opacity {Math.round(overlay.image.opacity * 100)}%</span>
                  <input id="overlay-opacity" type="range" min={20} max={100} step={5} value={Math.round(overlay.image.opacity * 100)} onChange={(e) => overlay.update({ opacity: Number(e.target.value) / 100 })} />
                </label>
                <div className="row">
                  <button type="button" onClick={() => { setOpen(false); onAlign(); }}>
                    Line up again
                  </button>
                  <button type="button" className="quiet" onClick={() => { if (window.confirm('Remove your image from this browser?')) overlay.remove(); }}>
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="muted imagery-foot" style={{ marginTop: 0 }}>
                  Line up a Google Maps screenshot, drone photo or site map on the plan. It stays in this browser.
                </span>
                <button type="button" onClick={() => { setOpen(false); onAlign(); }}>
                  <ImagePlus size={16} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6 }} />
                  Add your own image…
                </button>
              </>
            )}
            {overlay.error && <p className="error-text">{overlay.error}</p>}
          </div>
          <p className="muted imagery-foot">Imagery can be years old. Check the ground on site before you build.</p>
        </div>
      )}
    </div>
  );
}
