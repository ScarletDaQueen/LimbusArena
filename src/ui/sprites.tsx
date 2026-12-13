import type { CharacterDef, Unit } from '../engine/types';

// =====================================================================
//  SPRITES & VISUELS — fichiers dans /public/sprites/<perso>/<pose>.png
//  Un personnage sans entrée ici (ou sans fichier) retombe sur un portrait à initiale.
//  Pour ajouter un sprite : déposer le PNG dans public/sprites/<id>/ puis le déclarer dans SPRITES.
// =====================================================================
const BASE = import.meta.env.BASE_URL;
export const asset = (p: string) => `${BASE}${p}`.replace(/\/{2,}/g, '/');

/** Poses disponibles par personnage (nom du fichier sans .png). */
export const SPRITES: Record<string, string[]> = {
  sonic: ['idle', 'attack', 'special'],
  goku: ['idle', 'attack', 'ssj_idle', 'ssj_attack', 'ssj_hit'],
  megumin: ['idle'],
  ragna: ['idle', 'attack', 'special', 'hit'],
  subaru: ['idle', 'attack', 'defense', 'shamak', 'hand', 'beatrice_idle', 'beatrice_attack', 'beatrice_cast'],
};

export type Pose = 'idle' | 'attack' | 'defense' | 'special';

/** Choisit le fichier de sprite selon l'état de l'unité (forme, ressources) et la compétence utilisée. */
export function spriteUrl(charId: string, pose: Pose, u?: Unit | null, skillId?: string | null, slot?: string): string | null {
  const have = SPRITES[charId];
  if (!have) return null;
  const pick = (...names: string[]) => names.find((n) => have.includes(n)) ?? null;
  let f: string | null = null;
  const ssj = !!u && ((u.statuses['super_saiyan']?.count ?? 0) > 0 || (u.statuses['super_saiyan']?.potency ?? 0) > 0);
  switch (charId) {
    case 'goku':
      f = ssj ? (pose === 'idle' ? pick('ssj_idle') : pick('ssj_attack')) : pick(pose === 'idle' ? 'idle' : 'attack');
      break;
    case 'subaru':
      if (pose === 'idle') f = u && (u.res['mana'] ?? 0) >= 2 ? pick('beatrice_idle', 'idle') : pick('idle');
      else if (pose === 'defense') f = pick('defense');
      else if (skillId === 'subaru_hand') f = pick('hand');
      else if (skillId === 'subaru_shamak') f = pick('shamak');
      else if (skillId === 'subaru_minya') f = pick('beatrice_attack');
      else f = pick('attack');
      break;
    case 'sonic':
      f = pose === 'idle' ? pick('idle') : u?.flags['super'] || slot === 's3' ? pick('special', 'attack') : pick('attack');
      break;
    case 'ragna':
      f = pose === 'idle' ? pick('idle') : slot === 'ex' ? pick('special', 'attack') : pick('attack');
      break;
    default:
      f = pick(pose === 'idle' ? 'idle' : pose);
      if (!f) f = pick('idle');
  }
  return f ? asset(`sprites/${charId}/${f}.png`) : null;
}

/** Portrait : sprite si disponible, sinon initiale colorée. */
export function Portrait({ def, unit, pose = 'idle', skillId, slot, flip, size = 'md', className = '' }: {
  def: CharacterDef; unit?: Unit | null; pose?: Pose; skillId?: string | null; slot?: string; flip?: boolean; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string;
}) {
  const url = spriteUrl(def.id, pose, unit, skillId, slot);
  const style = { background: `linear-gradient(135deg, ${def.color}aa, #0c0c0f)` };
  return (
    <div className={`portrait p-${size} ${url ? 'has-sprite' : ''} ${className}`} style={style}>
      {url ? <img src={url} alt={def.name} className={flip ? 'flip' : ''} draggable={false} /> : def.name[0]}
    </div>
  );
}

/** Pièce : Head = or, Tails = bronze, Unbreakable = rouge (les deux faces). */
export function coinImg(face: 'heads' | 'tails' | 'unbreakable'): string { return asset(`coins/${face}.png`); }

/** Badge romain du nombre de pièces (1 à 10). */
export function CountBadge({ n, className = '' }: { n: number; className?: string }) {
  if (n >= 1 && n <= 10) return <img className={`count-badge ${className}`} src={asset(`coins/count${n}.png`)} alt={String(n)} title={`${n} pièce(s)`} />;
  return <span className={`count-badge txt ${className}`}>{n}</span>;
}
