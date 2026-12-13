import type { CharacterDef } from '../engine/types';

// =====================================================================
//  ÉQUILIBRAGE CENTRALISÉ — un seul endroit pour ajuster la force relative des 12 personnages.
//  hp  : multiplicateur des PV de base du personnage.
//  dmg : multiplicateur des dégâts infligés (appliqué après tous les autres bonus).
//  Ces valeurs ont été réglées par simulation (npm run tune / npm run simulate).
//  Les valeurs propres à un kit (Base Power, Coin Power, ressources...) restent dans le fichier du personnage.
// =====================================================================
export const BALANCE: Record<string, { hp: number; dmg: number }> = {
  sonic: { hp: 0.74, dmg: 0.55 },
  rodion: { hp: 1.2, dmg: 1.43 },
  yisang: { hp: 0.64, dmg: 0.41 },
  honglu: { hp: 0.9, dmg: 0.81 },
  outis: { hp: 0.76, dmg: 0.58 },
  ryoshu: { hp: 0.78, dmg: 0.62 },
  megumin: { hp: 1.51, dmg: 2.29 },
  subaru: { hp: 1.46, dmg: 2.14 },
  goku: { hp: 1.1, dmg: 1.21 },
  surtr: { hp: 1.14, dmg: 1.3 },
  roland: { hp: 1.13, dmg: 1.27 },
  ragna: { hp: 1.32, dmg: 1.74 },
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
