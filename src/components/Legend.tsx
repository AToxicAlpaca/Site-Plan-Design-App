import { ZONE_NAMES, type Analysis, type ZoneKind } from '../domain/analysis';
import { ZONE_STYLE } from '../map/style';

export function Legend({
  analysis,
  visible,
  onToggle,
  showLabels,
  onLabels,
}: {
  analysis: Analysis;
  visible: ZoneKind[];
  onToggle: (k: ZoneKind) => void;
  showLabels: boolean;
  onLabels: (v: boolean) => void;
}) {
  const kinds = (Object.keys(ZONE_NAMES) as ZoneKind[]).filter((k) => analysis.zones.some((z) => z.kind === k));
  return (
    <div className="map-legend" role="group" aria-labelledby="legend-h">
      <span className="label" id="legend-h">
        Zones
      </span>
      {kinds.length === 0 && <div className="muted" style={{ fontSize: 12 }}>Zones appear once a pad or hazard is placed.</div>}
      {kinds.map((k) => (
        <label className="check-row" key={k}>
          <input type="checkbox" checked={visible.includes(k)} onChange={() => onToggle(k)} />
          <span className="swatch-box" aria-hidden="true">
            <span className="swatch" style={{ borderTopColor: ZONE_STYLE[k].color, borderTopStyle: k === 'range-safety' || k === 'pyro-smoking' || k === 'control-range' ? 'dotted' : 'dashed' }} />
          </span>
          <span>{ZONE_NAMES[k]}</span>
        </label>
      ))}
      <label className="check-row" style={{ borderTop: '1px solid var(--color-border)', marginTop: 4 }}>
        <input type="checkbox" checked={showLabels} onChange={(e) => onLabels(e.target.checked)} />
        <span>Show labels</span>
      </label>
    </div>
  );
}
