import { asset } from './sprites';
import { isMuted, onMuteChange } from './sfx';

/**
 * Musique de fond des écrans hors combat (menu, index, draft). Un seul <audio> en boucle, avec fondu.
 * Le navigateur bloque l'autoplay : la lecture démarre au premier clic ou à la première touche.
 */
const VOL = 0.35;
let el: HTMLAudioElement | null = null;
let wanted = true;
let fade: number | undefined;

function audio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!el) { el = new Audio(asset('sounds/menu.mp3')); el.loop = true; el.preload = 'auto'; el.volume = 0; }
  return el;
}
function fadeTo(target: number, then?: () => void) {
  const a = audio(); if (!a) return;
  window.clearInterval(fade);
  fade = window.setInterval(() => {
    const d = target - a.volume;
    if (Math.abs(d) < 0.03) { a.volume = target; window.clearInterval(fade); then?.(); return; }
    a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.03));
  }, 40);
}
/** Applique l'état voulu (musique demandée et son non coupé). */
export function syncMusic(): void {
  const a = audio(); if (!a) return;
  if (wanted && !isMuted()) { void a.play().then(() => fadeTo(VOL)).catch(() => undefined); }
  else fadeTo(0, () => a.pause());
}
/** true : musique du menu ; false : combat (silence). */
export function setMusic(on: boolean): void { wanted = on; syncMusic(); }

if (typeof window !== 'undefined') {
  const start = () => { syncMusic(); };
  window.addEventListener('pointerdown', start, { passive: true });
  window.addEventListener('keydown', start);
}
onMuteChange(() => syncMusic());
