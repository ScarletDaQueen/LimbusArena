import type { CharacterDef } from '../engine/types';

// =====================================================================
//  ÉQUILIBRAGE CENTRALISÉ — un seul endroit pour ajuster la force relative des 12 personnages.
//  hp  : multiplicateur des PV de base du personnage.
//  dmg : multiplicateur des dégâts infligés (appliqué après tous les autres bonus).
//  Ces valeurs ont été réglées par simulation (npm run tune / npm run simulate).
//  Les valeurs propres à un kit (Base Power, Coin Power, ressources...) restent dans le fichier du personnage.
// =====================================================================
export const BALANCE: Record<string, { hp: number; dmg: number }> = {
  sonic: { hp: 0.74, dmg: 0.54 },
  rodion: { hp: 1.32, dmg: 1.73 },
  yisang: { hp: 0.69, dmg: 0.48 },
  honglu: { hp: 1.05, dmg: 1.1 },
  outis: { hp: 0.85, dmg: 0.73 },
  ryoshu: { hp: 0.81, dmg: 0.67 },
  megumin: { hp: 1.44, dmg: 2.08 },
  subaru: { hp: 1.38, dmg: 1.91 },
  goku: { hp: 1.02, dmg: 1.04 },
  surtr: { hp: 1.08, dmg: 1.16 },
  roland: { hp: 1.0, dmg: 0.99 },
  ragna: { hp: 1.2, dmg: 1.44 },
};

const baseHp = new Map<string, number>();

/** (Ré)applique BALANCE aux définitions. Idempotent. */
export function applyBalance(chars: CharacterDef[]): void {
  for (const c of chars) {
    if (!baseHp.has(c.id)) baseHp.set(c.id, c.hp);
    const b = BALANCE[c.id] ?? { hp: 1, dmg: 1 };
    c.hp = Math.round(baseHp.get(c.id)! * b.hp);
    c.dmgMult = b.dmg;
  }
}
