import { useMemo, useState } from 'react';
import { ALL_CHARACTERS as PLAYABLE, WIP_CHARACTERS } from '../data';

/** La fiche montre aussi les personnages codés dont les sprites arrivent bientôt (non jouables en partie). */
const ALL_CHARACTERS = [...PLAYABLE, ...WIP_CHARACTERS];
import { CHAR_ROLES, ROLES, type RoleId } from '../data/roles';
import { CharModal } from './CharModal';
import { CharCard } from './Draft';
import { Screen } from './Screens';

type Sort = 'default' | 'name' | 'hp' | 'speed';
const SORTS: { id: Sort; label: string }[] = [{ id: 'default', label: 'Ordre du jeu' }, { id: 'name', label: 'Nom' }, { id: 'hp', label: 'PV' }, { id: 'speed', label: 'Vitesse' }];

/** Sinners (ex-Index des personnages) : lire les kits (compétences, passifs, résistances) avant de jouer. */
export function CharIndex({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [roles, setRoles] = useState<RoleId[]>([]);
  const [fr, setFr] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const franchises = useMemo(() => [...new Set(ALL_CHARACTERS.map((c) => c.franchise))].sort(), []);
  const list = useMemo(() => {
    const l = ALL_CHARACTERS.filter((c) => `${c.name} ${c.title} ${c.franchise}`.toLowerCase().includes(q.toLowerCase())
      && (!fr || c.franchise === fr)
      && roles.every((r) => (CHAR_ROLES[c.id] ?? []).includes(r)));
    if (sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'hp') l.sort((a, b) => b.hp - a.hp);
    else if (sort === 'speed') l.sort((a, b) => b.speed[1] + b.speed[0] - (a.speed[1] + a.speed[0]));
    return l;
  }, [q, roles, fr, sort]);
  const def = ALL_CHARACTERS.find((c) => c.id === open);
  const toggle = (r: RoleId) => setRoles((x) => (x.includes(r) ? x.filter((y) => y !== r) : [...x, r]));
  return (
    <Screen title={`Sinners (${list.length}/${ALL_CHARACTERS.length})`} onBack={onBack} wide>
      <div className="index">
        <div className="index-head">
          <input className="search" style={{ marginLeft: 0 }} placeholder="Rechercher un nom, une série…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="idx-sel" value={fr} onChange={(e) => setFr(e.target.value)} title="Filtrer par série">
            <option value="">Toutes les séries</option>
            {franchises.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select className="idx-sel" value={sort} onChange={(e) => setSort(e.target.value as Sort)} title="Trier">
            {SORTS.map((s) => <option key={s.id} value={s.id}>Tri : {s.label}</option>)}
          </select>
        </div>
        <div className="idx-roles">
          {(Object.keys(ROLES) as RoleId[]).map((r) => (
            <button key={r} className={`idx-role ${roles.includes(r) ? 'on' : ''}`} style={{ ['--rc' as string]: ROLES[r].color }} title={ROLES[r].desc} onClick={() => toggle(r)}>{ROLES[r].label}</button>
          ))}
          {(roles.length > 0 || fr || q) && <button className="idx-role clear" onClick={() => { setRoles([]); setFr(''); setQ(''); }}>✕ Réinitialiser</button>}
        </div>
        <p className="muted small">Clique sur un personnage pour lire ses statistiques, passifs, résistances et toutes ses compétences. Les filtres de rôle se cumulent.</p>
        <div className="index-grid">
          {list.map((c, i) => <CharCard key={c.id} id={c.id} delay={Math.min(i, 12) * 30} onClick={() => setOpen(c.id)} />)}
        </div>
        {!list.length && <div className="muted idx-empty">Aucun personnage ne correspond à ces filtres.</div>}
        {def && <CharModal def={def} onClose={() => setOpen(null)} />}
      </div>
    </Screen>
  );
}
