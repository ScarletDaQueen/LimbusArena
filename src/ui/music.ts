import { asset } from './sprites';
import { getVol, isMuted, onMuteChange } from './sfx';
import { RANDOM_TRACK, TRACKS, poolFor } from '../data/tracks';
import type { Category } from '../data/tracks';
import { onRadioChange, radioChoice } from './radio';

/**
 * Musique de fond. Une catégorie (menu / bans / combat) est demandée par l'écran ; la piste jouée est celle
 * que le joueur a choisie dans la Radio. Un <audio> en boucle par piste, avec fondu.
 * Le navigateur bloque l'autoplay : la lecture démarre au premier clic ou à la première touche.
 */
const VOL = 0.35;
const els: Record<string, HTMLAudioElement> = {};
const fades: Record<string, number> = {};
let wanted: Category | null = null;
let rolled: string | null = null;
/** Tire une piste du pool de combat (différente de la précédente). */
function roll(cat: Category): string {
  const all = poolFor(cat);
  const pool = all.filter((id) => id !== rolled);
  rolled = pool[Math.floor(Math.random() * pool.length)] ?? all[0];
  return rolled;
}
function currentTrack(): string | null {
  if (!wanted) return null;
  const c = radioChoice(wanted);
  if (c !== RANDOM_TRACK) return c;
  if (!rolled || !poolFor(wanted).includes(rolled)) roll(wanted);
  return rolled;
}

function audio(id: string): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  const t = TRACKS.find((x) => x.id === id); if (!t) return null;
  if (!els[id]) { const a = new Audio(asset(t.file)); a.loop = true; a.preload = 'auto'; a.volume = 0; els[id] = a; }
  return els[id];
}
function fadeTo(id: string, target: number, then?: () => void) {
  const a = audio(id); if (!a) return;
  window.clearInterval(fades[id]);
  fades[id] = window.setInterval(() => {
    const d = target - a.volume;
    if (Math.abs(d) < 0.03) { a.volume = target; window.clearInterval(fades[id]); then?.(); return; }
    a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.03));
  }, 40);
}
/** Applique l'état voulu : la piste de la catégorie monte, les autres descendent (et se mettent en pause). */
export function syncMusic(): void {
  const cur = currentTrack();
  TRACKS.forEach((t) => {
    const a = audio(t.id); if (!a) return;
    if (cur === t.id && !isMuted()) void a.play().then(() => fadeTo(t.id, VOL * (t.gain ?? 1) * getVol('music'))).catch(() => undefined);
    else fadeTo(t.id, 0, () => a.pause());
  });
}
/** Choisit la catégorie de fond ; null = silence. */
export function setMusic(c: Category | null): void { if (c !== wanted && c) roll(c); wanted = c; syncMusic(); }
/** Écoute d'une piste isolée depuis la Radio (aperçu). */
export function previewTrack(id: string | null): void {
  TRACKS.forEach((t) => { const a = audio(t.id); if (!a) return; if (t.id === id && !isMuted()) { void a.play().then(() => fadeTo(t.id, VOL * (t.gain ?? 1) * getVol('music'))).catch(() => undefined); } else if (t.id !== id) fadeTo(t.id, 0, () => a.pause()); });
}

if (typeof window !== 'undefined') {
  syncMusic();
  const start = () => { syncMusic(); };
  window.addEventListener('pointerdown', start, { passive: true });
  window.addEventListener('keydown', start);
}
onMuteChange(() => syncMusic());
onRadioChange(() => syncMusic());
