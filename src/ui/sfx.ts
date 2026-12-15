import { asset } from './sprites';

/** Effets sonores (coin, stagger, message de l'Index). Mutable, volume réglé, sans effet si l'audio est bloqué. */
export type Sfx = 'coin' | 'stagger' | 'index';
const FILES: Record<Sfx, string> = { coin: 'sounds/coin.mp3', stagger: 'sounds/stagger.mp3', index: 'sounds/index.mp3' };
const VOL: Record<Sfx, number> = { coin: 0.45, stagger: 0.7, index: 0.8 };
const cache: Partial<Record<Sfx, HTMLAudioElement>> = {};
let muted = false;
try { muted = localStorage.getItem('sfx-muted') === '1'; } catch { /* stockage indisponible */ }

export const isMuted = (): boolean => muted;
export function setMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem('sfx-muted', m ? '1' : '0'); } catch { /* ignore */ }
}

export function playSfx(name: Sfx): void {
  if (muted || typeof Audio === 'undefined') return;
  try {
    const base = (cache[name] ??= new Audio(asset(FILES[name])));
    const a = base.cloneNode(true) as HTMLAudioElement; // permet de superposer plusieurs pièces
    a.volume = VOL[name];
    void a.play().catch(() => undefined);
  } catch { /* audio non disponible */ }
}
