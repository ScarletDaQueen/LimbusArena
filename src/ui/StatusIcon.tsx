import { asset } from './sprites';

/** Statuts qui ont une icône (public/status/<id>.webp). Icônes officielles (Limbus) ou dessinées dans le même style ; sans icône : étiquette texte. */
const ICONS = new Set<string>(['accelerating_future','acceleration_round','aggro','ammo','artwork_tibia','attack_power_down','attack_power_up','avenging','base_power_down','base_power_up','bind','bladetrail','bleed','burn','chant','charge','clash_power_down','clash_power_up','coin_power_down','coin_power_up','corpus_theater','crit_damage_up','damage_down','damage_up','defense_level_down','defense_level_up','defense_power_down','defense_power_up','entangled_life','exhausted','fragile','game_target','haste','offense_level_down','offense_level_up','paralyze','phantom_trace','plus_coin_boost','plus_coin_drop','poise','power_down','power_up','prescript_target','protection','ridiculous_grit','rl_w_allas','rl_w_atelier','rl_w_mook','rl_w_wheel','rupture','shield','shin_dihui','shin_disgrace','sinking','sizzling_wound','super_saiyan','surtr_twilight','trauma','tremor','wound_casing_mask']);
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
