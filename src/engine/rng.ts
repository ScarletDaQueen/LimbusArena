// RNG déterministe (mulberry32). L'état (uint32) est stocké DANS BattleState :
// deux clients qui partent du même état et des mêmes actions obtiennent exactement le même résultat.
export function nextRand(holder: { rng: number }): number {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(holder: { rng: number }, min: number, max: number): number {
  return min + Math.floor(nextRand(holder) * (max - min + 1));
}

/** Hash de chaîne -> seed uint32 (pour dériver des seeds de salon). */
export function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Mélange de Fisher–Yates avec le RNG fourni. */
export function shuffle<T>(holder: { rng: number }, arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(holder) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
