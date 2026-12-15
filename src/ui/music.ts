import { asset } from './sprites';
import { getVol, isMuted, onMuteChange } from './sfx';

/**
 * Musique de fond des écrans hors combat (menu, index, draft). Un seul <audio> en boucle, avec fondu.
 * Le navigateur bloque l'autoplay : la lecture démarre au premier clic ou à la première touche.
 */
const VOL = 0.35;
export type Track = 'loading' | 'menu' | 'battle';
const FILES: Record<Track, string> = { loading: 'sounds/loading.mp3', menu: 'sounds/menu.mp3', battle: 'sounds/battle.mp3' };
const els: Partial<Record<Track, HTMLAudioElement>> = {};
const fades: Partial<Record<Track, number>> = {};
let wanted: Track | null = 'loading';

function audio(t: Track): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!els[t]) { const a = new Audio(asset(FILES[t])); a.loop = true; a.preload = 'auto'; a.volume = 0; els[t] = a; }
  return els[t]!;
}
function fadeTo(t: Track, target: number, then?: () => void) {
  const a = audio(t); if (!a) return;
  window.clearInterval(fades[t]);
  fades[t] = window.setInterval(() => {
    const d = target - a.volume;
    if (Math.abs(d) < 0.03) { a.volume = target; window.clearInterval(fades[t]); then?.(); return; }
    a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.03));
  }, 40);
}
/** Applique l'état voulu : la piste demandée monte, l'autre descend (et se met en pause). */
export function syncMusic(): void {
  (Object.keys(FILES) as Track[]).forEach((t) => {
    const a = audio(t); if (!a) return;
    if (wanted === t && !isMuted()) void a.play().then(() => fadeTo(t, VOL * getVol('music'))).catch(() => undefined);
    else fadeTo(t, 0, () => a.pause());
  });
}
/** Choisit la piste de fond ; null = silence. */
export function setMusic(t: Track | null): void { wanted = t; syncMusic(); }

if (typeof window !== 'undefined') {
  syncMusic(); // tente la lecture tout de suite (acceptée si le navigateur autorise l'autoplay)
  const start = () => { syncMusic(); };
  window.addEventListener('pointerdown', start, { passive: true });
  window.addEventListener('keydown', start);
}
onMuteChange(() => syncMusic());
