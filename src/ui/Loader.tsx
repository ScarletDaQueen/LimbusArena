import { useEffect, useRef, useState } from 'react';
import { asset } from './sprites';
import { preloadSfx } from './sfx';
import { setMusic } from './music';
import { Volume } from './Volume';

const MIN_MS = 2800;

/** Charge tous les fichiers du site (images, sons) en suivant la progression. Un échec isolé ne bloque jamais l'entrée. */
async function preload(onProgress: (done: number, total: number) => void): Promise<number> {
  let list: { u: string; t: 'img' | 'audio' }[] = [];
  try { list = await (await fetch(asset('manifest.json'), { cache: 'no-cache' })).json(); } catch { /* sans manifeste : on charge juste le minimum */ }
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
        <div className="ldr-chase" style={{ left: `${100 - pct}%` }}>
          <img className="ldr-yi" src={asset('ui/loading/yisang.png')} alt="" draggable={false} />
          <img className="ldr-ryo" src={asset('ui/loading/ryoshu.png')} alt="" draggable={false} />
        </div>
      </div>
      {ready && <div className="ldr-enter">▶ ENTRER</div>}
    </div>
  );
}
