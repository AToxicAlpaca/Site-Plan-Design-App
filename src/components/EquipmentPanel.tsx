import { equipmentList, inventory } from '../domain/equipment';
import type { SitePlan } from '../domain/types';

export function EquipmentPanel({ plan, onSelect }: { plan: SitePlan; onSelect: (id: string) => void }) {
  const lines = equipmentList(plan);
  const inv = inventory(plan);
  return (
    <>
      <div className="section">
        <h2>Safety equipment</h2>
        <p className="muted" style={{ marginTop: 4 }}>
          Derived from the placed elements and each person's activities. Place gear on the map to show its location.
        </p>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th style={{ textAlign: 'right' }}>Need</th>
              <th style={{ textAlign: 'right' }}>Have</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const ok = l.tracking === 'bring' ? null : l.have >= l.required;
              return (
                <tr key={l.id}>
                  <td>
                    {l.name}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {l.level === 'recommended' ? 'Recommended · ' : ''}
                      {l.tracking === 'placed' ? 'placed on map' : l.tracking === 'issued' ? 'issued to people' : 'pack list'} · {l.source}
                    </div>
                  </td>
                  <td className="num">{l.required || '—'}</td>
                  <td className="num">{l.tracking === 'bring' ? '—' : l.have}</td>
                  <td>
                    {ok === null ? (
                      <span className="badge info">Pack</span>
                    ) : ok ? (
                      <span className="badge nominal">● OK</span>
                    ) : l.level === 'required' ? (
                      <span className="badge caution">◆ Short</span>
                    ) : (
                      <span className="badge info">Add</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="section">
        <h2>Itemized inventory</h2>
        <p className="muted" style={{ marginTop: 4 }}>
          Energetics, gases, fuels, generators, anchors and safety gear, with number and mass or volume (R&amp;R §5.9).
        </p>
        {inv.length === 0 ? (
          <p className="muted">Nothing to itemize yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Item</th>
                <th style={{ textAlign: 'right' }}>Qty</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {inv.map((r) => (
                <tr key={r.elementId}>
                  <td>{r.category}</td>
                  <td>
                    <button className="quiet" style={{ padding: 0, minHeight: 0, textDecoration: 'underline', fontFamily: 'inherit', fontWeight: 400 }} onClick={() => onSelect(r.elementId)}>
                      {r.label}
                    </button>
                  </td>
                  <td className="num">{r.quantity}</td>
                  <td>{r.amount || (r.needsAmount ? <span className="badge caution">◆ Missing</span> : <span className="muted">—</span>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
