import { useEffect, useMemo, useRef, useState } from 'react';
import { parseCoordinates } from '../domain/coords';
import { fmtM } from '../format';
import { fitImage, type OverlayImage } from '../map/overlay';

type Mark = { u: number; v: number } | null;
type Which = 'a' | 'b';

const fmtCoord = (p: { lat: number; lng: number }) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;

/** Lines up the team's own image: choose it, mark two points on it, and give their coordinates. */
export function OverlayDialog({ initial, onSave, onClose }: { initial: OverlayImage | null; onSave: (img: OverlayImage) => void; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(initial?.blob ?? null);
  const [name, setName] = useState(initial?.name ?? '');
  const [size, setSize] = useState<{ w: number; h: number } | null>(initial ? { w: initial.width, h: initial.height } : null);
  const [marks, setMarks] = useState<Record<Which, Mark>>({ a: initial ? { u: initial.a.u, v: initial.a.v } : null, b: initial ? { u: initial.b.u, v: initial.b.v } : null });
  const [text, setText] = useState<Record<Which, string>>({ a: initial ? fmtCoord(initial.a.at) : '', b: initial ? fmtCoord(initial.b.at) : '' });
  const [active, setActive] = useState<Which>('a');
  const [credit, setCredit] = useState(initial?.credit ?? '');
  const [zoom, setZoom] = useState<'fit' | 1 | 2>('fit');
  const [loadError, setLoadError] = useState('');
  const first = useRef<HTMLInputElement>(null);

  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ''), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setLoadError('That file is not an image. Use a PNG or JPEG.');
      return;
    }
    const u = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setSize({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(u);
    };
    img.onerror = () => {
      setLoadError('That image could not be read. Use a PNG or JPEG.');
      URL.revokeObjectURL(u);
    };
    img.src = u;
    setLoadError('');
    setBlob(f);
    setName(f.name);
    setMarks({ a: null, b: null });
    setActive('a');
  };

  const at = { a: parseCoordinates(text.a), b: parseCoordinates(text.b) };
  const ready = size && marks.a && marks.b && at.a && at.b;
  const result = ready ? fitImage(size.w, size.h, { ...marks.a!, at: at.a! }, { ...marks.b!, at: at.b! }) : null;

  const mark = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!size) return;
    const r = e.currentTarget.getBoundingClientRect();
    const u = Math.round(((e.clientX - r.left) / r.width) * size.w);
    const v = Math.round(((e.clientY - r.top) / r.height) * size.h);
    setMarks((m) => ({ ...m, [active]: { u, v } }));
    if (active === 'a' && !marks.b) setActive('b');
  };

  const place = () => {
    if (!blob || !size || !result?.ok || !at.a || !at.b || !marks.a || !marks.b) return;
    onSave({
      name,
      blob,
      width: size.w,
      height: size.h,
      a: { ...marks.a, at: at.a },
      b: { ...marks.b, at: at.b },
      credit: credit.trim(),
      opacity: initial?.opacity ?? 1,
      visible: true,
    });
  };

  const pointField = (w: Which) => {
    const label = w === 'a' ? 'A' : 'B';
    return (
      <div className={`tie-point${active === w ? ' active' : ''}`}>
        <div className="row">
          <button type="button" aria-pressed={active === w} onClick={() => setActive(w)} disabled={!size}>
            Mark point {label}
          </button>
          <span className="muted">{marks[w] ? `Marked at ${marks[w]!.u}, ${marks[w]!.v} px` : 'Not marked yet'}</span>
        </div>
        <label className="field" htmlFor={`tie-${w}`}>
          <span>Point {label} coordinates</span>
          <input id={`tie-${w}`} value={text[w]} placeholder="47.991081, -81.851242" onChange={(e) => setText((t) => ({ ...t, [w]: e.target.value }))} />
          {text[w] && !at[w] && <span className="error-text">Can’t read that. Paste the coordinates Google Maps copies, for example 47.991081, -81.851242.</span>}
        </label>
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal overlay-dialog" role="dialog" aria-modal="true" aria-labelledby="overlay-title">
        <div className="tie-image" aria-label="Your image">
          {url && size ? (
            <div className="tie-canvas" style={{ width: zoom === 'fit' ? '100%' : `${size.w * zoom}px` }} onClick={mark}>
              <img src={url} alt={name} draggable={false} />
              {(['a', 'b'] as Which[]).map((w) =>
                marks[w] ? (
                  <span key={w} className={`tie-mark${active === w ? ' active' : ''}`} style={{ left: `${(marks[w]!.u / size.w) * 100}%`, top: `${(marks[w]!.v / size.h) * 100}%` }}>
                    {w.toUpperCase()}
                  </span>
                ) : null,
              )}
            </div>
          ) : (
            <p className="muted tie-empty">{loadError || 'Choose an image to start.'}</p>
          )}
        </div>
        <div className="tie-form">
          <h2 id="overlay-title">Use your own image</h2>
          <label className="field" htmlFor="overlay-file">
            <span>Image</span>
            <input ref={first} id="overlay-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0])} />
            <span className="help">
              {name ? `${name}. ` : ''}A screenshot of Google Maps in satellite view works well: keep north up and don’t tilt it. Drone photos and site maps work if they are north-up and seen from straight above.
            </span>
          </label>
          <p className="help-text">
            Pick two landmarks far apart, toward opposite corners (road junctions, cleared corners, building corners). For each, click it on the image, then right-click the same spot in Google Maps, click the coordinates to copy them, and paste them here.
          </p>
          {pointField('a')}
          {pointField('b')}
          {size && (
            <div className="row" role="group" aria-label="Image zoom">
              <span className="label">Zoom</span>
              {(['fit', 1, 2] as const).map((z) => (
                <button key={String(z)} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)}>
                  {z === 'fit' ? 'Fit' : `${z * 100}%`}
                </button>
              ))}
            </div>
          )}
          <label className="field" htmlFor="overlay-credit" style={{ marginTop: 12 }}>
            <span>Credit (optional)</span>
            <input id="overlay-credit" value={credit} placeholder="Imagery ©2026 Google" onChange={(e) => setCredit(e.target.value)} />
            <span className="help">Shown in the map corner and on image exports.</span>
          </label>
          {result && (
            <p className={result.ok ? (result.warning ? 'notice caution' : 'value') : 'error-text'} role="status">
              {result.ok
                ? `${result.warning ? `${result.warning} ` : ''}The image covers ${fmtM(result.fit.widthM)} × ${fmtM(result.fit.heightM)} (${result.fit.mPerPxX.toFixed(2)}\u00a0m per pixel).`
                : result.error}
            </p>
          )}
          <div className="row">
            <button type="button" className="primary" disabled={!result?.ok} onClick={place}>
              Place on map
            </button>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
