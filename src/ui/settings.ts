import { useEffect, useState } from 'react';

/** Réglages locaux (par appareil). Le son est géré par sfx.ts, la musique par radio.ts. */
export interface Settings { reduceMotion: boolean; confirmLeave: boolean; compact: boolean; stage: string }
const KEY = 'settings';
const DEFAULTS: Settings = { reduceMotion: false, confirmLeave: true, compact: false, stage: 'random' };
let cur: Settings = { ...DEFAULTS };
try { cur = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* stockage indisponible */ }
const subs = new Set<() => void>();
const apply = () => { if (typeof document !== 'undefined') { document.body.classList.toggle('reduce-motion', cur.reduceMotion); document.body.classList.toggle('compact-ui', cur.compact); } };
apply();
export const getSettings = (): Settings => cur;
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]): void {
  cur = { ...cur, [k]: v }; try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* ignore */ } apply(); subs.forEach((f) => f());
}
export function resetSettings(): void { cur = { ...DEFAULTS }; try { localStorage.removeItem(KEY); } catch { /* ignore */ } apply(); subs.forEach((f) => f()); }
export function useSettings(): Settings {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return cur;
}
