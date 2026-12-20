import { useState } from 'react';
import type { FieldDef } from '../domain/catalog';
import type { Params } from '../domain/types';

export function ParamField({
  def,
  value,
  onChange,
  idPrefix,
}: {
  def: FieldDef;
  value: Params[string];
  onChange: (v: Params[string]) => void;
  idPrefix: string;
}) {
  const id = `${idPrefix}-${def.key}`;
  const missing =
    def.required && (value === undefined || value === '' || (def.kind === 'number' && !(Number(value) > 0)));
  if (def.kind === 'bool')
    return (
      <label className="check-row" htmlFor={id}>
        <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        <span>{def.label}</span>
      </label>
    );
  return (
    <label className={`field${missing ? ' required-missing' : ''}`} htmlFor={id}>
      <span>
        {def.label}
        {def.unit && <span className="unit">({def.unit})</span>}
        {def.required && <span className="muted"> · required</span>}
      </span>
      {def.kind === 'combo' ? (
        <Combo id={id} options={def.options!} value={value === undefined ? '' : String(value)} onChange={onChange} />
      ) : def.kind === 'select' ? (
        <select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
          {def.options!.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : def.kind === 'number' ? (
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={def.min}
          step={def.step ?? 'any'}
          value={value === undefined || value === '' ? '' : Number(value)}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
          aria-describedby={def.help ? `${id}-help` : undefined}
        />
      ) : (
        <input id={id} type="text" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} aria-describedby={def.help ? `${id}-help` : undefined} />
      )}
      {def.help && (
        <span className="help" id={`${id}-help`}>
          {def.help}
        </span>
      )}
    </label>
  );
}

export function NumberInput({
  id,
  label,
  unit,
  value,
  onChange,
  step = 'any',
  min,
}: {
  id: string;
  label: string;
  unit?: string;
  value: number;
  onChange: (v: number) => void;
  step?: number | 'any';
  min?: number;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>
        {label}
        {unit && <span className="unit">({unit})</span>}
      </span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        value={Number.isFinite(value) ? Number(value.toFixed(2)) : ''}
        onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))}
      />
    </label>
  );
}

const OTHER = '__other__';

/** Dropdown of common choices; "Other" reveals a text box for anything else. */
function Combo({ id, options, value, onChange }: { id: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const known = value === '' || options.includes(value);
  const [typing, setTyping] = useState(!known);
  const showText = typing || !known;
  return (
    <>
      <select
        id={id}
        value={showText ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) {
            setTyping(true);
            onChange('');
          } else {
            setTyping(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTHER}>Other…</option>
      </select>
      {showText && (
        <input aria-label="Other, type it in" placeholder="Type it in" value={value} autoFocus={typing && value === ''} onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}
