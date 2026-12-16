/** Niveaux joueur : une partie terminée = 5 EXP. Niveau 1→2 : 10 EXP, 2→3 : 20 EXP, puis ×1,25 à chaque niveau (arrondi). */
export const EXP_PER_GAME = 5;
export const expToNext = (level: number): number => (level <= 1 ? 10 : level === 2 ? 20 : Math.round(20 * Math.pow(1.25, level - 2)));

export interface LevelInfo { level: number; into: number; need: number; ratio: number }
/** Niveau, EXP dans le niveau courant et EXP requis pour le suivant, à partir de l'EXP total. */
export function levelInfo(totalExp: number): LevelInfo {
  let level = 1, left = Math.max(0, Math.floor(totalExp));
  for (;;) {
    const need = expToNext(level);
    if (left < need) return { level, into: left, need, ratio: need ? left / need : 0 };
    left -= need; level++;
  }
}

/** Enkephalin : +1 toutes les 5 minutes (calculé aussi côté serveur, hors ligne compris). */
export const ENK_INTERVAL_MS = 5 * 60 * 1000;
export const enkAccrued = (enkAt: string | number | Date, now = Date.now()): number => Math.max(0, Math.floor((now - new Date(enkAt).getTime()) / ENK_INTERVAL_MS));
