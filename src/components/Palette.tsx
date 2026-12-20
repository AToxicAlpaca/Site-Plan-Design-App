import { useState } from 'react';
import { CATEGORIES, ELEMENT_TYPES, type CategoryId } from '../domain/catalog';
import type { ElementTypeId, SitePlan } from '../domain/types';
import { ElementIcon } from '../map/icons';

const GEOM_HINT = { point: 'Click to place', line: 'Click points, double-click to finish', area: 'Click corners, double-click to finish' };

const OPEN_KEY = 'palette-open';

export function Palette({
  plan,
  placing,
  onPick,
}: {
  plan: SitePlan;
  placing: ElementTypeId | null;
  onPick: (t: ElementTypeId | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<CategoryId[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '["launch"]');
    } catch {
      return ['launch'];
    }
  });
  const toggle = (id: CategoryId) => {
    const next = open.includes(id) ? open.filter((x) => x !== id) : [...open, id];
    setOpen(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify(next));
  };
  const count = (t: ElementTypeId) => plan.elements.filter((e) => e.type === t).length;
  const q = query.trim().toLowerCase();
  const matches = (name: string, desc: string) => !q || name.toLowerCase().includes(q) || desc.toLowerCase().includes(q);

  return (
    <div className="section palette">
      <label className="field" htmlFor="palette-search" style={{ marginBottom: 8 }}>
        <span className="sr-only">Find an element</span>
        <input id="palette-search" type="search" placeholder="Find an element" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {CATEGORIES.map((c) => {
        const items = ELEMENT_TYPES.filter((t) => t.category === c.id && matches(t.name, t.description));
        if (!items.length) return null;
        const placed = items.reduce((s, t) => s + count(t.id), 0);
        const isOpen = Boolean(q) || open.includes(c.id);
        return (
          <div className="palette-group" key={c.id}>
            <button className="group-head" aria-expanded={isOpen} aria-controls={`cat-${c.id}`} onClick={() => toggle(c.id)}>
              <span className="chev" aria-hidden="true">
                {isOpen ? '▾' : '▸'}
              </span>
              <span>{c.name}</span>
              {placed > 0 && <span className="count">{placed}</span>}
            </button>
            {isOpen && (
              <div id={`cat-${c.id}`} role="group" aria-label={c.name}>
                {items.map((t) => (
                  <button
                    key={t.id}
                    className="palette-item"
                    aria-pressed={placing === t.id}
                    title={`${t.description} ${GEOM_HINT[t.geometry]}.`}
                    onClick={() => onPick(placing === t.id ? null : t.id)}
                  >
                    <span className="icon-box">
                      <ElementIcon type={t.id} />
                    </span>
                    <span>{t.name}</span>
                    <span className="count" aria-label={`${count(t.id)} placed`}>
                      {count(t.id) || ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
