import type { CharacterDef } from '../engine/types';

// =====================================================================
//  ÉQUILIBRAGE CENTRALISÉ — un seul endroit pour ajuster la force relative des 12 personnages.
//  hp  : multiplicateur des PV de base du personnage.
//  dmg : multiplicateur des dégâts infligés (appliqué après tous les autres bonus).
//  Ces valeurs ont été réglées par simulation (npm run tune / npm run simulate).
//  Les valeurs propres à un kit (Base Power, Coin Power, ressources...) restent dans le fichier du personnage.
// =====================================================================
export const BALANCE: Record<string, { hp: number; dmg: number }> = {
  sonic: { hp: 0.86, dmg: 0.72 },
  rodion: { hp: 1.23, dmg: 1.51 },
  yisang: { hp: 0.62, dmg: 0.4 },
  honglu: { hp: 0.94, dmg: 0.89 },
  outis: { hp: 0.86, dmg: 0.75 },
  ryoshu: { hp: 0.73, dmg: 0.55 },
  megumin: { hp: 1.67, dmg: 2.5 },
  subaru: { hp: 1.31, dmg: 1.73 },
  goku: { hp: 0.97, dmg: 0.95 },
  surtr: { hp: 1.11, dmg: 1.22 },
  roland: { hp: 1.02, dmg: 1.02 },
  ragna: { hp: 1.36, dmg: 1.84 },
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
