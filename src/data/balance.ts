import type { CharacterDef } from '../engine/types';

// =====================================================================
//  ÉQUILIBRAGE CENTRALISÉ — un seul endroit pour ajuster la force relative des personnages.
//  hp  : multiplicateur des PV de base du personnage.
//  dmg : multiplicateur des dégâts infligés (appliqué après tous les autres bonus).
//  Ces valeurs ont été réglées par simulation (npm run tune / npm run simulate).
//  Les valeurs propres à un kit (Base Power, Coin Power, ressources...) restent dans le fichier du personnage.
// =====================================================================
export const BALANCE: Record<string, { hp: number; dmg: number }> = {
  sonic: { hp: 0.84, dmg: 0.60 },
  rodion: { hp: 1.23, dmg: 1.52 },
  yisang: { hp: 0.60, dmg: 0.40 },
  honglu: { hp: 0.93, dmg: 0.87 },
  outis: { hp: 0.83, dmg: 0.69 },
  ryoshu: { hp: 0.82, dmg: 0.69 },
  megumin: { hp: 1.70, dmg: 2.10 },
  subaru: { hp: 1.26, dmg: 1.59 },
  goku: { hp: 0.98, dmg: 0.97 },
  surtr: { hp: 1.28, dmg: 1.62 },
  roland: { hp: 1.13, dmg: 1.64 },
  ragna: { hp: 1.31, dmg: 1.72 },
  teto: { hp: 2.0, dmg: 3.0 },
  miku: { hp: 2.0, dmg: 4.4 },
  ironmouse: { hp: 3.4, dmg: 2.4 },
  gilgamesh: { hp: 1.1, dmg: 1.1 },
  josuke: { hp: 2.2, dmg: 2.3 },
  uryu: { hp: 1.0, dmg: 1.2 },
  natsu: { hp: 0.9, dmg: 1.0 },
  mahito: { hp: 1.0, dmg: 0.95 },
  simon: { hp: 1, dmg: 2.7 },
  zani: { hp: 0.7, dmg: 0.5 },
  tooru: { hp: 0.85, dmg: 0.8 },
  tooruh: { hp: 1.5, dmg: 1.6 },
  wou: { hp: 1.7, dmg: 1.9 },
  wutooru: { hp: 1, dmg: 0.7 },
  erza: { hp: 2.9, dmg: 4.8 },
  jeannealter: { hp: 0.85, dmg: 0.65 },
  jeannedarc: { hp: 1.3, dmg: 1.9 },
  kiwi: { hp: 1.9, dmg: 2.4 },
  yuno: { hp: 1.3, dmg: 3 },
};

/** Buff global de PV (×2 pour tous, ×3 pour Yi Sang), appliqué en plus de BALANCE. */
export const HP_BUFF: Record<string, number> = { yisang: 3, simon: 1 };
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
