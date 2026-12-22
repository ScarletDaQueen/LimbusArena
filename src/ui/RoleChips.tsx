import { ROLES, rolesOf } from '../data/roles';

export function RoleChips({ id }: { id: string }) {
  const r = rolesOf(id);
  if (!r.length) return null;
  return <div className="role-chips">{r.map((k) => <span key={k} className="role-chip" style={{ ['--rc' as string]: ROLES[k].color }} title={ROLES[k].desc}>{ROLES[k].label}</span>)}</div>;
}
