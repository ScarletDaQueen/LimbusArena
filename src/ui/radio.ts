import { useEffect, useState } from 'react';
import { CATEGORIES, DEFAULT_RADIO, NO_TRACK, RANDOM_TRACK, TRACKS } from '../data/tracks';
import type { Category } from '../data/tracks';
import { saveProfile } from '../net/account';

/** Choix de musique par catégorie : gardés sur l'appareil, et copiés sur le compte si le joueur est connecté. */
const KEY = 'radio';
const valid = (id: unknown): id is string => typeof id === 'string' && (id === NO_TRACK || id === RANDOM_TRACK || TRACKS.some((t) => t.id === id));
let prefs: Record<Category, string> = { ...DEFAULT_RADIO };
try { const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}'); for (const c of CATEGORIES) if (valid(raw[c.id])) prefs[c.id] = raw[c.id]; } catch { /* stockage indisponible */ }
// Migration unique : l'ancien choix par défaut « battle » devient « aléatoire » (nouvelle liste de combat).
let migrated = false;
try { migrated = localStorage.getItem('radio_v2') === '1'; if (!migrated) { if (prefs.battle === 'battle') prefs = { ...prefs, battle: RANDOM_TRACK }; localStorage.setItem('radio_v2', '1'); localStorage.setItem(KEY, JSON.stringify(prefs)); } } catch { /* ignore */ }
try { if (localStorage.getItem('radio_v3') !== '1') { if (prefs.bans === 'menu') prefs = { ...prefs, bans: 'neutral' }; localStorage.setItem('radio_v3', '1'); localStorage.setItem(KEY, JSON.stringify(prefs)); } } catch { /* ignore */ }
let remoteMigrated = false; try { remoteMigrated = localStorage.getItem('radio_v2r') === '1'; } catch { /* ignore */ }
const subs = new Set<() => void>();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ } subs.forEach((f) => f()); };

export const radioChoice = (c: Category): string => prefs[c];
export const onRadioChange = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function setRadioChoice(c: Category, id: string, logged: boolean): void {
  if (!valid(id)) return;
  prefs = { ...prefs, [c]: id }; persist();
  if (logged) void saveProfile({ radio: { ...prefs } });
}
/** À la connexion : reprend les choix enregistrés sur le compte. */
export function applyRemoteRadio(remote: Record<string, string> | null | undefined): void {
  if (!remote) return;
  if (!remoteMigrated) { remoteMigrated = true; try { localStorage.setItem('radio_v2r', '1'); } catch { /* ignore */ } if (remote.battle === 'battle') remote = { ...remote, battle: RANDOM_TRACK };
    if (remote.bans === 'menu') remote = { ...remote, bans: 'neutral' }; }
  let ch = false;
  for (const c of CATEGORIES) if (valid(remote[c.id]) && remote[c.id] !== prefs[c.id]) { prefs = { ...prefs, [c.id]: remote[c.id] }; ch = true; }
  if (ch) persist();
}
export function useRadio(): Record<Category, string> {
  const [, force] = useState(0);
  useEffect(() => onRadioChange(() => force((n) => n + 1)), []);
  return prefs;
}
