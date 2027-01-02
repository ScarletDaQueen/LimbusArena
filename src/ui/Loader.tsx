import { useEffect, useRef, useState } from 'react';
import { asset } from './sprites';
import { preloadSfx } from './sfx';
import { setMusic } from './music';
import { Volume } from './Volume';

const MIN_MS = 2800;

type Item = { u: string; t: 'img' | 'audio' };
/** Indispensable pour afficher le menu et les écrans : le reste (sprites, skins, auras, bannières, musiques) arrive en arrière-plan. */
const CRITICAL = /^(ui|coins|status|avatars|passives|skillfx|skills)\//;

/** Charge en arrière-plan ce qui n'était pas indispensable à l'entrée (peu de connexions, images d'abord, sons à la fin). */
function warm(list: Item[]): void {
  // Connexion lente ou économie de données : on ne télécharge rien d'inutile en arrière-plan (tout se charge alors à la demande).
  const nc = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (nc?.saveData || /(^|-)2g$/.test(nc?.effectiveType ?? '')) return;
  const queue = [...list.filter((f) => f.t === 'img'), ...list.filter((f) => f.t !== 'img')];
  const one = (f: Item) => new Promise<void>((res) => {
    if (f.t === 'img') { const i = new Image(); i.onload = i.onerror = () => res(); i.src = asset(f.u); }
    else fetch(asset(f.u)).then((r) => r.arrayBuffer()).catch(() => undefined).finally(() => res());
  });
  const worker = async () => { for (let f = queue.shift(); f; f = queue.shift()) { await one(f); await new Promise((r) => setTimeout(r, 30)); } };
  const go = () => { for (let k = 0; k < 2; k++) void worker(); };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (ric) ric(go); else setTimeout(go, 800);
}

/** Charge les fichiers critiques en suivant la progression. Un échec isolé ne bloque jamais l'entrée. */
async function preload(onProgress: (done: number, total: number) => void): Promise<number> {
  let all: Item[] = [];
  try { all = await (await fetch(asset('manifest.json'), { cache: 'no-cache' })).json(); } catch { /* sans manifeste : on charge juste le minimum */ }
  const list = all.filter((f) => CRITICAL.test(f.u));
  const rest = all.filter((f) => !CRITICAL.test(f.u));
  const total = list.length + 2;
  let done = 0, failed = 0;
  const tick = () => onProgress(++done, total);
  const one = (f: { u: string; t: string }) => new Promise<void>((res) => {
    if (f.t === 'img') {
      const i = new Image();
      i.onload = () => { void i.decode?.().catch(() => undefined); tick(); res(); };
      i.onerror = () => { failed++; tick(); res(); };
      i.src = asset(f.u);
    } else {
      fetch(asset(f.u)).then((r) => r.arrayBuffer()).catch(() => { failed++; }).finally(() => { tick(); res(); });
    }
  });
  const queue = list.slice();
  const worker = async () => { for (let f = queue.shift(); f; f = queue.shift()) await one(f); };
  await Promise.all([
    ...Array.from({ length: 6 }, worker),
    preloadSfx().catch(() => undefined).finally(tick),
    (document.fonts?.ready ?? Promise.resolve()).catch(() => undefined).finally(tick),
  ]);
  warm(rest); // le jeu est prêt : le reste se charge en arrière-plan
  return failed;
}

/** Écran de chargement : Ryoshu poursuit Yi Sang le long de la barre, la tête de Don Quichotte tourne au centre. */
export function Loader({ onEnter }: { onEnter: () => void }) {
  const [p, setP] = useState(0);        // progression réelle 0..1
  const [shown, setShown] = useState(0); // progression affichée (lissée)
  const [ready, setReady] = useState(false);
  const [out, setOut] = useState(false);
  const t0 = useRef(performance.now());

  useEffect(() => {
    let off = false;
    void preload((d, t) => { if (!off) setP(d / t); }).then((failed) => {
      if (failed) console.warn(`[chargement] ${failed} fichier(s) introuvable(s)`);
      if (!off) setP(1);
    });
    return () => { off = true; };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const timeCap = Math.min(1, (performance.now() - t0.current) / MIN_MS);
      setShown((s) => {
        const target = Math.min(p, timeCap);
        return s + (target - s) * 0.12 > target - 0.002 ? target : s + (target - s) * 0.12;
      });
    }, 30);
    return () => window.clearInterval(id);
  }, [p]);

  useEffect(() => { if (shown >= 0.999 && p >= 1) setReady(true); }, [shown, p]);

  const enter = () => {
    if (!ready || out) return;
    setMusic('menu'); // le clic débloque l'audio : la musique du menu prend le relais
    setOut(true);
    window.setTimeout(onEnter, 700);
  };
  const pct = Math.round(shown * 100);

  return (
    <div className={`ldr ${out ? 'out' : ''} ${ready ? 'ready' : ''}`} onClick={enter} role="status" aria-live="polite">
      <div className="ldr-bg" style={{ backgroundImage: `url(${asset('ui/loading/bg.jpg')})` }} />
      <div className="ldr-vig" />
      <h1 className="ldr-title">MULTIVERSAL <span>CLASHING</span> ARENA</h1>
      <div className="ldr-vol" onClick={(e) => e.stopPropagation()}><Volume className="in-bar" /></div>
      <div className="ldr-spin"><img src={asset('ui/loading/quixote.png')} alt="" draggable={false} /></div>
      <div className="ldr-lab">{ready ? 'CLIQUE POUR ENTRER' : `CHARGEMENT… ${pct}%`}</div>
      <div className="ldr-run">
        <div className="ldr-track"><i style={{ width: `${pct}%` }} /></div>
        <div className="ldr-chase" style={{ left: `${pct}%` }}>
          <img className="ldr-yi" src={asset('ui/loading/yisang.png')} alt="" draggable={false} />
          <img className="ldr-ryo" src={asset('ui/loading/ryoshu.png')} alt="" draggable={false} />
        </div>
      </div>
      {ready && <div className="ldr-enter">▶ ENTRER</div>}
    </div>
  );
}
