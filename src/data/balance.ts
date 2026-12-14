import type { CharacterDef } from '../engine/types';

// =====================================================================
//  ÉQUILIBRAGE CENTRALISÉ — un seul endroit pour ajuster la force relative des 12 personnages.
//  hp  : multiplicateur des PV de base du personnage.
//  dmg : multiplicateur des dégâts infligés (appliqué après tous les autres bonus).
//  Ces valeurs ont été réglées par simulation (npm run tune / npm run simulate).
//  Les valeurs propres à un kit (Base Power, Coin Power, ressources...) restent dans le fichier du personnage.
// =====================================================================
export const BALANCE: Record<string, { hp: number; dmg: number }> = {
  sonic: { hp: 0.88, dmg: 0.75 },
  rodion: { hp: 1.29, dmg: 1.67 },
  yisang: { hp: 0.60, dmg: 0.40 },
  honglu: { hp: 1.03, dmg: 1.07 },
  outis: { hp: 0.86, dmg: 0.74 },
  ryoshu: { hp: 0.85, dmg: 0.75 },
  megumin: { hp: 1.80, dmg: 2.50 },
  subaru: { hp: 1.31, dmg: 1.72 },
  goku: { hp: 1.03, dmg: 1.07 },
  surtr: { hp: 1.30, dmg: 1.66 },
  roland: { hp: 1.22, dmg: 1.46 },
  ragna: { hp: 1.39, dmg: 1.93 },
};

/** Buff global de PV (×2 pour tous, ×3 pour Yi Sang), appliqué en plus de BALANCE. */
export const HP_BUFF: Record<string, number> = { yisang: 3 };
export const HP_BUFF_DEFAULT = 2;

const baseHp = new Map<string, number>();

/** (Ré)applique BALANCE aux définitions. Idempotent. */
export function applyBalance(chars: CharacterDef[]): void {
  for (const c of chars) {
    if (!baseHp.has(c.id)) baseHp.set(c.id, c.hp);
    const b = BALANCE[c.id] ?? { hp: 1, dmg: 1 };
    c.hp = Math.round(baseHp.get(c.id)! * b.hp * (HP_BUFF[c.id] ?? HP_BUFF_DEFAULT));
    c.dmgMult = b.dmg;
  }
}
