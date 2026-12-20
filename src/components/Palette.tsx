import { CATEGORIES, ELEMENT_TYPES } from '../domain/catalog';
import type { ElementTypeId, SitePlan } from '../domain/types';

const GEOM_HINT = { point: 'Click to place', line: 'Click points, double-click to finish', area: 'Click corners, double-click to finish' };

export function Palette({
  plan,
  placing,
  onPick,
}: {
  plan: SitePlan;
  placing: ElementTypeId | null;
  onPick: (t: ElementTypeId | null) => void;
}) {
  const count = (t: ElementTypeId) => plan.elements.filter((e) => e.type === t).length;
  return (
    <div className="section">
      <h2>Place elements</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        Everything the Launch Canada site plan must show (R&amp;R §5.9). Pick one, then click the map.
      </p>
      {CATEGORIES.map((c) => (
        <div className="palette-group" key={c.id} role="group" aria-labelledby={`cat-${c.id}`}>
          <span className="label" id={`cat-${c.id}`}>
            {c.name}
          </span>
          {ELEMENT_TYPES.filter((t) => t.category === c.id).map((t) => (
            <button
              key={t.id}
              className="palette-item"
              aria-pressed={placing === t.id}
              title={`${t.description} ${GEOM_HINT[t.geometry]}.`}
              onClick={() => onPick(placing === t.id ? null : t.id)}
            >
              <span className="symbol" aria-hidden="true">
                {t.code}
              </span>
              <span>
                {t.name}
                <span className="geom"> · {t.geometry}</span>
              </span>
              <span className="count" aria-label={`${count(t.id)} placed`}>
                {count(t.id) || ''}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
