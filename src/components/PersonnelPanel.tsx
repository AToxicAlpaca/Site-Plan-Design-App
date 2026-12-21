import { Trash2 } from 'lucide-react';
import { traitsOf, typeOf } from '../domain/catalog';
import { ACTIVITIES, PHASES, PPE, ROLES, requiredPpe, roleName } from '../domain/personnel';
import { newPerson } from '../domain/plan';
import { RED_FLAG_MAX_CREW } from '../domain/rules';
import type { ActivityId, Person, PhaseId, RoleId, SitePlan } from '../domain/types';
import { usePlan } from '../state/store';

export function PersonnelPanel({ plan }: { plan: SitePlan }) {
  const { dispatch } = usePlan();
  const crew = plan.personnel.filter((p) => p.redFlagCrew).length;
  const stations = plan.elements.filter((e) => {
    const t = typeOf(e.type);
    const tr = traitsOf(e);
    return t.geometry !== 'line' && (tr.occupied || tr.launchSource || e.type === 'gse-panel' || e.type === 'marshalling-area');
  });
  const lcp = plan.elements.find((e) => e.type === 'launch-control-point');

  return (
    <div className="section">
      <h2>Personnel</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        Who is on site, what they handle, their PPE and where they are in each phase. Red flag allows at most {RED_FLAG_MAX_CREW} arming crew at the pad; everyone else is at the launch control point.
      </p>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="primary" onClick={() => dispatch({ type: 'add-person', person: newPerson(plan.personnel.length + 1) })}>
          Add person
        </button>
        {lcp && plan.personnel.length > 0 && (
          <button
            onClick={() => {
              for (const p of plan.personnel)
                if (!p.stations.launch) dispatch({ type: 'update-person', id: p.id, patch: { stations: { ...p.stations, launch: lcp.id } } });
            }}
          >
            Send unassigned to control point at T−0
          </button>
        )}
      </div>
      <p className="value">
        {plan.personnel.length} people · <span className={crew > RED_FLAG_MAX_CREW ? 'badge warning' : ''}>{crew} / {RED_FLAG_MAX_CREW} Red flag crew</span>
      </p>
      {plan.personnel.length === 0 && <p className="muted">No personnel yet. Add the people coming to the launch to plan their stations and PPE.</p>}
      {plan.personnel.map((p) => (
        <PersonCard key={p.id} person={p} stations={stations} />
      ))}
    </div>
  );
}

function PersonCard({ person, stations }: { person: Person; stations: { id: string; label: string }[] }) {
  const { dispatch } = usePlan();
  const update = (patch: Partial<Person>) => dispatch({ type: 'update-person', id: person.id, patch });
  const need = requiredPpe(person.activities);
  const missing = need.filter((x) => !person.ppe.includes(x));
  const idp = `p-${person.id}`;
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <details className="person">
      <summary>
        <strong>{person.name || 'Unnamed'}</strong>
        <span className="muted">{roleName(person.role)}</span>
        {person.redFlagCrew && <span className="badge info">Red flag crew</span>}
        {missing.length > 0 && <span className="badge caution">◆ PPE</span>}
      </summary>
      <div className="body">
        <div className="grid-2">
          <label className="field" htmlFor={`${idp}-name`}>
            <span>Name</span>
            <input id={`${idp}-name`} value={person.name} onChange={(e) => update({ name: e.target.value })} />
          </label>
          <label className="field" htmlFor={`${idp}-role`}>
            <span>Role</span>
            <select id={`${idp}-role`} value={person.role} onChange={(e) => update({ role: e.target.value as RoleId })}>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={person.redFlagCrew} onChange={(e) => update({ redFlagCrew: e.target.checked, activities: e.target.checked && !person.activities.includes('arming') ? [...person.activities, 'arming'] : person.activities })} />
          <span>Red flag arming crew (wears the Red flag lei)</span>
        </label>
        <fieldset>
          <legend className="label">Activities</legend>
          {ACTIVITIES.map((a) => (
            <label className="check-row" key={a.id}>
              <input type="checkbox" checked={person.activities.includes(a.id)} onChange={() => update({ activities: toggle<ActivityId>(person.activities, a.id) })} />
              <span>{a.name}</span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className="label">PPE issued</legend>
          {PPE.map((item) => {
            const req = need.includes(item.id);
            return (
              <label className="check-row" key={item.id}>
                <input type="checkbox" checked={person.ppe.includes(item.id)} onChange={() => update({ ppe: toggle(person.ppe, item.id) })} />
                <span>
                  {item.name}
                  {req && !person.ppe.includes(item.id) && <span className="badge caution" style={{ marginLeft: 6 }}>Needed</span>}
                  {req && person.ppe.includes(item.id) && <span className="muted"> · needed</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
        <fieldset>
          <legend className="label">Station by phase</legend>
          {PHASES.map((ph) => (
            <label className="field" key={ph.id} htmlFor={`${idp}-${ph.id}`}>
              <span>
                {ph.name} <span className="muted">· {ph.window}</span>
              </span>
              <select id={`${idp}-${ph.id}`} value={person.stations[ph.id]} onChange={(e) => update({ stations: { ...person.stations, [ph.id as PhaseId]: e.target.value } })}>
                <option value="">Not assigned</option>
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
        <button className="with-icon" onClick={() => dispatch({ type: 'delete-person', id: person.id })}>
          <Trash2 size={16} aria-hidden="true" />
          Remove person
        </button>
      </div>
    </details>
  );
}
