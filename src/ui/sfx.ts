import { asset } from './sprites';

/**
 * Effets sonores (coin, stagger, message de l'Index) via Web Audio : chargement unique, lectures superposables
 * (plusieurs pièces à la suite) et déblocage de l'audio au premier clic (règle d'autoplay des navigateurs).
 */
export type Sfx = 'coin' | 'stagger' | 'index' | 'sizzling' | 'reload' | 'startturn' | 'duel' | 'duelwin' | 'win' | 'lose' | 'dice'
  | 'miku_andnow' | 'miku_one' | 'miku_two' | 'miku_three' | 'miku_ready';
const FILES: Record<Sfx, string> = {
  coin: 'sounds/coin.mp3', stagger: 'sounds/stagger.mp3', index: 'sounds/index.mp3',
  sizzling: 'sounds/fx/sizzling.mp3', reload: 'sounds/fx/reload.mp3', startturn: 'sounds/fx/startturn.mp3', duel: 'sounds/fx/duel.mp3',
  duelwin: 'sounds/fx/duelwin.mp3', win: 'sounds/fx/win.mp3', lose: 'sounds/fx/lose.mp3', dice: 'sounds/fx/dice.mp3',
  miku_andnow: 'sounds/fx/miku_andnow.mp3', miku_one: 'sounds/fx/miku_one.mp3', miku_two: 'sounds/fx/miku_two.mp3', miku_three: 'sounds/fx/miku_three.mp3', miku_ready: 'sounds/fx/miku_ready.mp3',
};
const VOL: Record<Sfx, number> = { coin: 0.6, stagger: 0.9, index: 0.9, sizzling: 0.9, reload: 0.9, startturn: 0.5, duel: 0.6, duelwin: 0.6, win: 0.8, lose: 0.8, dice: 0.7, miku_andnow: 0.9, miku_one: 0.9, miku_two: 0.9, miku_three: 0.9, miku_ready: 0.8 };

let ctx: AudioContext | null = null;
const buffers: Partial<Record<Sfx, AudioBuffer>> = {};
const loading: Partial<Record<Sfx, Promise<void>>> = {};
let muted = false;
try { muted = localStorage.getItem('sfx-muted') === '1'; } catch { /* stockage indisponible */ }

/** Compteur de lectures (diagnostic / tests). */
export const sfxStats = Object.fromEntries(Object.keys(FILES).map((k) => [k, 0])) as Record<Sfx, number>;
if (typeof window !== 'undefined') (window as unknown as { __sfx?: typeof sfxStats }).__sfx = sfxStats;

export type VolKind = 'music' | 'sfx';
const readVol = (k: string): number => { try { const v = parseFloat(localStorage.getItem(k) ?? ''); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; } catch { return 1; } };
let volMusic = readVol('vol-music'), volSfx = readVol('vol-sfx');
export const getVol = (k: VolKind): number => (k === 'music' ? volMusic : volSfx);
export function setVol(k: VolKind, v: number): void {
  v = Math.min(1, Math.max(0, v));
  if (k === 'music') volMusic = v; else volSfx = v;
  try { localStorage.setItem(k === 'music' ? 'vol-music' : 'vol-sfx', String(v)); } catch { /* ignore */ }
  muteListeners.forEach((f) => f());
}
export const isMuted = (): boolean => muted;
export function setMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem('sfx-muted', m ? '1' : '0'); } catch { /* ignore */ }
  muteListeners.forEach((f) => f());
}
const muteListeners: (() => void)[] = [];
export const onMuteChange = (f: () => void): void => { muteListeners.push(f); };

function context(): AudioContext | null {
  if (ctx) return ctx;
  const C = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  if (!C) return null;
  try { ctx = new C(); } catch { ctx = null; }
  return ctx;
}

function load(name: Sfx): Promise<void> {
  const c = context();
  if (!c) return Promise.resolve();
  return (loading[name] ??= fetch(asset(FILES[name]))
    .then((r) => r.arrayBuffer())
    .then((b) => c.decodeAudioData(b))
    .then((buf) => { buffers[name] = buf; })
    .catch(() => { delete loading[name]; }));
}

/** Décode tous les effets (sans geste de l'utilisateur) : sert à l'écran de chargement. */
export function preloadSfx(): Promise<void> {
  return Promise.all((Object.keys(FILES) as Sfx[]).map(load)).then(() => undefined);
}

/** Précharge les sons et débloque l'audio : à appeler après un geste de l'utilisateur. */
export function unlockSfx(): void {
  const c = context();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  (Object.keys(FILES) as Sfx[]).forEach((n) => void load(n));
}
if (typeof window !== 'undefined') {
  const once = () => { unlockSfx(); };
  window.addEventListener('pointerdown', once, { passive: true });
  window.addEventListener('keydown', once);
}

export function playSfx(name: Sfx): void {
  if (muted) return;
  const c = context();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  const go = () => {
    const buf = buffers[name];
    if (!buf) return;
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = VOL[name] * volSfx;
    src.buffer = buf;
    src.connect(g).connect(c.destination);
    src.start();
    sfxStats[name]++;
  };
  if (buffers[name]) go(); else void load(name).then(go);
}

/** Joue des répliques l'une après l'autre (chaque réplique attend la fin de la précédente). Retourne une fonction d'annulation. */
export function playSfxSeq(names: Sfx[]): () => void {
  let stop = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = (i: number) => {
    if (stop || i >= names.length) return;
    const n = names[i];
    playSfx(n);
    const dur = buffers[n]?.duration ?? 1.2;
    timer = setTimeout(() => step(i + 1), dur * 1000 + 80);
  };
  step(0);
  return () => { stop = true; if (timer) clearTimeout(timer); };
}
