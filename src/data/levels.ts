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

/** Capacité d'Enkephalin : 130 au niveau 1, +1 par niveau. La régénération s'arrête au maximum. */
export const ENK_BASE_MAX = 130;
export const enkMax = (level: number): number => ENK_BASE_MAX + Math.max(1, level) - 1;
/** 20 Enkephalin = 1 Enkephalin Module. */
export const MODULE_COST = 20;

export interface EnkInfo { enk: number; max: number; full: boolean; nextMs: number; modules: number; craftable: number }
/** État d'Enkephalin affiché (même calcul que le serveur : +1 / 5 min depuis enk_at, plafonné au maximum). */
export function enkInfo(p: { exp: number; enk: number; enk_at: string; enk_modules: number }, now = Date.now()): EnkInfo {
  const max = enkMax(levelInfo(p.exp).level);
  const base = Number(p.enk);
  if (base >= max) return { enk: base, max, full: true, nextMs: 0, modules: p.enk_modules, craftable: Math.floor(base / MODULE_COST) };
  const elapsed = Math.max(0, now - new Date(p.enk_at).getTime());
  const enk = Math.min(max, base + Math.floor(elapsed / ENK_INTERVAL_MS));
  const full = enk >= max;
  return { enk, max, full, nextMs: full ? 0 : ENK_INTERVAL_MS - (elapsed % ENK_INTERVAL_MS), modules: p.enk_modules, craftable: Math.floor(enk / MODULE_COST) };
}
