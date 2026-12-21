import { Trash2 } from 'lucide-react';
import { anchorOf, referenceElement, zonesFor } from '../domain/analysis';
import { typeOf } from '../domain/catalog';
import { bearing, compass, destination, distance, fromLocal, pathLength, polygonArea, toLocal } from '../domain/geo';
import type { LatLng, SiteElement, SitePlan } from '../domain/types';
import { fmtBearing, fmtLatLng, fmtM, fmtNum } from '../format';
import { usePlan } from '../state/store';
import { NumberInput, ParamField } from './Field';

/** Moves every point of an element so that its anchor lands on `target`. */
function translate(e: SiteElement, target: LatLng): LatLng[] {
  const a = anchorOf(e);
  const d = toLocal(a, target);
  return e.points.map((p) => {
    const l = toLocal(a, p);
    return fromLocal(a, l.x + d.x, l.y + d.y);
  });
}

export function Inspector({ plan, element, onClose }: { plan: SitePlan; element: SiteElement; onClose: () => void }) {
  const { dispatch } = usePlan();
  const type = typeOf(element.type);
  const ref = referenceElement(plan);
  const isRef = ref?.id === element.id;
  const a = anchorOf(element);
  const update = (patch: Partial<SiteElement>, coalesce = true) =>
    dispatch({ type: 'update-element', id: element.id, patch, coalesce });
  const setParam = (k: string, v: unknown) => {
    const patch: Partial<SiteElement> = { params: { ...element.params, [k]: v as SiteElement['params'][string] } };
    // Name an "Other" element after what it is, until the user gives it a label of their own.
    const auto = element.label.startsWith(type.name) || element.label === String(element.params.description ?? '');
    if (type.category === 'other' && k === 'description' && auto) patch.label = String(v || `${type.name} 1`);
    update(patch);
  };
  const zones = zonesFor(element);
  const idp = `el-${element.id}`;

  const dist = ref && !isRef ? distance(anchorOf(ref), a) : 0;
  const brg = ref && !isRef ? bearing(anchorOf(ref), a) : 0;
  const moveTo = (d: number, b: number) => {
    if (!ref) return;
    update({ points: translate(element, destination(anchorOf(ref), b, Math.max(0, d))) });
  };

  return (
    <div className="section" aria-labelledby="insp-h">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <span className="label">{type.name}</span>
          <h2 id="insp-h">{element.label}</h2>
        </div>
        <button className="quiet" onClick={onClose} aria-label="Close inspector">
          Close
        </button>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>
        {type.description}
      </p>

      <label className="field" htmlFor={`${idp}-label`}>
        <span>Label</span>
        <input id={`${idp}-label`} value={element.label} onChange={(e) => update({ label: e.target.value })} />
      </label>

      <fieldset>
        <legend className="label">Position</legend>
        {isRef ? (
          <p className="muted">This is the reference pad. All dimensions are measured from it.</p>
        ) : ref ? (
          <div className="grid-2">
            <NumberInput id={`${idp}-dist`} label={`Distance from ${ref.label}`} unit="m" value={dist} min={0} step={1} onChange={(d) => moveTo(d, brg)} />
            <NumberInput id={`${idp}-brg`} label="Bearing" unit="° true" value={brg} step={1} onChange={(b) => moveTo(dist, b)} />
          </div>
        ) : (
          <p className="muted">Place a launch tower, pad or test stand to dimension from it.</p>
        )}
        <p className="value" style={{ margin: 0 }}>
          {fmtLatLng(a)}
          {!isRef && ref && (
            <span className="muted">
              {' '}
              · {fmtM(dist)} {compass(brg)} ({fmtBearing(brg)})
            </span>
          )}
        </p>
        {type.traits.launchSource && !isRef && (
          <button style={{ marginTop: 8 }} onClick={() => dispatch({ type: 'meta', patch: { referenceId: element.id } })}>
            Measure from this pad
          </button>
        )}
      </fieldset>

      {type.geometry === 'point' ? (
        <div className="grid-3">
          <NumberInput id={`${idp}-w`} label="Width" unit="m" value={element.width} min={0.1} step={0.1} onChange={(v) => update({ width: v })} />
          <NumberInput id={`${idp}-l`} label="Length" unit="m" value={element.length} min={0.1} step={0.1} onChange={(v) => update({ length: v })} />
          <NumberInput id={`${idp}-r`} label="Rotation" unit="°" value={element.rotation} step={5} onChange={(v) => update({ rotation: ((v % 360) + 360) % 360 })} />
        </div>
      ) : (
        <p className="value">
          {type.geometry === 'line'
            ? `Length ${fmtM(pathLength(element.points))}`
            : `Area ${fmtNum(polygonArea(element.points), 0)}\u00a0m²`}
          <span className="muted"> · drag the white vertices on the map to reshape</span>
        </p>
      )}
      {['launch-tower', 'lc-launch-pad', 'test-stand', 'blast-deflector'].includes(element.type) && (
        <p className="help muted" style={{ marginTop: -4 }}>
          Rotation is the {element.type === 'blast-deflector' ? 'deflection direction' : element.type === 'test-stand' ? 'thrust direction' : 'launch azimuth'}, shown by the line from the symbol.
        </p>
      )}

      <NumberInput id={`${idp}-q`} label="Quantity" value={element.quantity} min={1} step={1} onChange={(v) => update({ quantity: Math.max(1, Math.round(v)) })} />

      {type.fields.map((f) => (
        <ParamField key={f.key} def={f} value={element.params[f.key]} onChange={(v) => setParam(f.key, v)} idPrefix={idp} />
      ))}

      <label className="field" htmlFor={`${idp}-notes`}>
        <span>Notes</span>
        <textarea id={`${idp}-notes`} value={element.notes} onChange={(e) => update({ notes: e.target.value })} />
      </label>

      {zones.length > 0 && (
        <fieldset>
          <legend className="label">Zones from this element</legend>
          <table>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id} title={z.source}>
                  <td>
                    {z.label}
                    {z.detail && <div className="muted">{z.detail}</div>}
                  </td>
                  <td className="num">{fmtM(z.radiusM)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
      )}

      <div className="row">
        <button
          onClick={() => {
            const copy = { ...element, id: Math.random().toString(36).slice(2, 10), label: `${element.label} copy`, points: element.points.map((p) => destination(p, 90, 5)) };
            dispatch({ type: 'add-element', element: copy });
          }}
        >
          Duplicate
        </button>
        <button className="with-icon" onClick={() => { dispatch({ type: 'delete-element', id: element.id }); onClose(); }}>
          <Trash2 size={16} aria-hidden="true" />
          Delete element
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>Delete can be undone with Undo (Ctrl+Z).</p>
    </div>
  );
}
