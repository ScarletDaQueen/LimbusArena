import type { Unit } from '../engine/types';

/** Auras animées (GIF/WebP transparents 16:9) posées sur les persos selon leurs statuts. */
export interface Aura { id: string; file: string; layer: 'front' | 'back' }
const A = (id: string, layer: 'front' | 'back' = 'front'): Aura => ({ id, file: `auras/${id}.webp`, layer });

/** `marked` : uid des unités désignées par une Prescript de l'Index (fleur sur la cible). */
export function aurasOf(u: Unit | null | undefined, marked?: ReadonlySet<string>): Aura[] {
  if (!u || !u.alive) return [];
  const out: Aura[] = [];
  const st = u.statuses;
  if (u.charId === 'outis' && (st['ridiculous_grit']?.count ?? 0) > 0) out.push(A('grit', 'back'));
  if (u.charId === 'yisang' && (u.res['grace'] ?? 0) >= 3) out.push(A('grace', 'back'));
  if (u.charId === 'ryoshu' && (st['entangled_life']?.potency ?? 0) > 0) out.push(A('entangled'));
  if (u.charId === 'surtr' && st['surtr_twilight']) out.push(A('laevateinn', 'back'));
  if (u.charId === 'rodion' && u.flags['overheat']) out.push(A('overheat'));
  if (st['shin_dihui'] || st['shin_disgrace']) out.push(A('shin', 'back'));
  if (st['game_target']) out.push(A('gametarget'));
  if (marked?.has(u.uid)) out.push(A('prescript'));
  return out;
}
