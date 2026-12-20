import type { Analysis } from '../domain/analysis';
import type { Severity } from '../domain/types';

export const SEVERITY_LABEL: Record<Severity, string> = {
  warning: 'Warning',
  caution: 'Caution',
  info: 'Advisory',
  nominal: 'Nominal',
};

export function StatusSummary({ analysis }: { analysis: Analysis }) {
  const { warning, caution } = analysis.counts;
  if (!warning && !caution)
    return (
      <div className="status-summary" role="status" aria-live="polite">
        <span className="badge nominal">● Nominal</span>
      </div>
    );
  return (
    <div className="status-summary" role="status" aria-live="polite">
      {warning > 0 && (
        <span className="badge warning">
          ▲ <span className="n">{warning}</span> Warning{warning > 1 ? 's' : ''}
        </span>
      )}
      {caution > 0 && (
        <span className="badge caution">
          ◆ <span className="n">{caution}</span> Caution{caution > 1 ? 's' : ''}
        </span>
      )}
    </div>
  );
}

const ICON: Record<Severity, string> = { warning: '▲', caution: '◆', info: 'ℹ', nominal: '●' };

export function ChecksPanel({ analysis, onSelect }: { analysis: Analysis; onSelect: (id: string) => void }) {
  return (
    <div className="section" aria-labelledby="checks-h">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 id="checks-h">Safety checks</h2>
        <StatusSummary analysis={analysis} />
      </div>
      {analysis.checks.length === 0 ? (
        <p className="muted">No issues found. Checks run against the placed elements and the personnel plan.</p>
      ) : (
        <ul className="checks">
          {analysis.checks.map((c) => (
            <li key={c.id} className={c.severity}>
              <button onClick={() => c.elementIds[0] && onSelect(c.elementIds[0])} disabled={!c.elementIds.length}>
                <div className="head">
                  <span className={`badge ${c.severity}`}>
                    {ICON[c.severity]} {SEVERITY_LABEL[c.severity]}
                  </span>
                  <span className="label">{c.area}</span>
                </div>
                <div>{c.message}</div>
                <div className="src">{c.source}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
