import { asset } from './sprites';

/** Statuts qui ont une icône (public/status/<id>.webp). Les autres gardent l'étiquette texte. */
const ICONS = new Set<string>(['bleed','burn','rupture','tremor','sinking','poise','charge','ammo','fragile','protection','paralyze','haste','bind','plus_coin_boost','aggro','acceleration_round','accelerating_future','game_target','shin_disgrace','wound_casing_mask','sizzling_wound','prescript_target','corpus_theater','artwork_tibia','avenging','bladetrail','shin_dihui','entangled_life','phantom_trace']);
export const hasStatusIcon = (id: string): boolean => ICONS.has(id);

export interface StatusLike { id: string; name: string; text: string; desc: string; kind: string; next: boolean }

/** Statut affiché comme dans Limbus : icône + valeur (Potency, /Count). Le nom et la description sont dans l'infobulle. */
export function StatusChip({ s, tip }: { s: StatusLike; tip?: string }) {
  const title = `${s.name} ${s.text} — ${s.desc}${s.next ? ' — s’applique au prochain tour' : ''}${tip ?? ''}`;
  if (!ICONS.has(s.id)) {
    return <span className={`badge ${s.kind} ${s.next ? 'next' : ''}`} title={title}>{s.name} {s.text}{s.next ? ' ⏭' : ''}</span>;
  }
  const [pot, cnt] = s.text.split('/');
  return (
    <span className={`st-chip ${s.kind} ${s.next ? 'next' : ''}`} title={title}>
      <img src={asset(`status/${s.id}.webp`)} alt={s.name} draggable={false} />
      {s.text !== '•' && <b>{pot}{cnt !== undefined && <i>/{cnt}</i>}</b>}
      {s.next && <u>⏭</u>}
    </span>
  );
}
