import { useRef, useState } from 'react';
import { ALL_CHARACTERS } from '../data';
import { extractItems, useAccount, useCatalog } from '../net/account';
import type { Drop, ShopItem } from '../net/account';
import { supabaseConfigured } from '../net/supabaseTransport';
import { Screen } from './Screens';
import { Avatar } from './Profile';
import { useEnkInfo } from './Menu';
import { getSettings } from './settings';
import { asset } from './sprites';

const STARS = (r: number) => '★'.repeat(r);
const KIND_LABEL: Record<ShopItem['kind'], string> = { pfp: 'Image de profil', skin: 'Skin', deco: 'Décoration de bannière' };

/** Visuel d'un objet : image de profil, bannière ou skin (placeholder tant qu'il n'y a pas d'image). */
export function ItemArt({ it, size = 64 }: { it: ShopItem; size?: number }) {
  if (it.kind === 'pfp') return <Avatar id={`item:${it.id}`} size={size} />;
  if (it.kind === 'deco') return <img className="deco-img" src={asset(`decos/${it.file}`)} alt="" draggable={false} loading="lazy" />;
  const ch = ALL_CHARACTERS.find((c) => c.id === it.char_id);
  return <div className="skin-ph">{ch ? <Avatar id={`char:${ch.id}`} size={size} /> : '?'}<span>SKIN</span></div>;
}

type Phase = 'idle' | 'confirm' | 'anim' | 'result';

export function ExtractionScreen({ onBack }: { onBack: () => void }) {
  const { profile: p, status } = useAccount();
  const cat = useCatalog();
  const E = useEnkInfo();
  const [phase, setPhase] = useState<Phase>('idle');
  const [n, setN] = useState<1 | 10>(10);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [refund, setRefund] = useState(0);
  const [err, setErr] = useState('');
  const lock = useRef(false);
  const pool = cat.filter((i) => i.gacha);
  const byId = (id: string) => cat.find((i) => i.id === id);
  const modules = E?.modules ?? 0;
  const enk = E?.enk ?? 0;
  const can = (k: 1 | 10) => !!p && (k === 10 ? modules >= 1 : enk >= 2);

  const ask = (k: 1 | 10) => { setN(k); setErr(''); setPhase('confirm'); };
  const run = async () => {
    if (lock.current) return;            // un double clic ne lance qu'une seule extraction
    lock.current = true; setErr('');
    setPhase('anim');
    const t0 = Date.now();
    try {
      const r = await extractItems(n);
      if (typeof r === 'string') { setErr(r); setPhase('idle'); return; }
      const wait = getSettings().reduceMotion ? 0 : Math.max(0, 2600 - (Date.now() - t0));
      await new Promise((ok) => setTimeout(ok, wait));
      setDrops(r.items); setRefund(r.refund); setPhase('result');
    } catch { setErr('Erreur réseau, réessaie.'); setPhase('idle'); }
    finally { lock.current = false; }
  };

  const best = drops.reduce((m, d) => Math.max(m, byId(d.id)?.rarity ?? 1), 1);
  const count = (r: number) => pool.filter((i) => i.rarity === r).length;

  return (
    <Screen title="Extraction" sub="Invocation" onBack={onBack} wide>
      {(!supabaseConfigured() || status === 'out') && <div className="notice">Connecte-toi (Profil) pour extraire. Le tirage et le paiement sont gérés côté serveur.</div>}
      {phase === 'anim' && (
        <div className="ex-anim" role="status" aria-label="Extraction en cours">
          <div className="ex-orb"><i /><i /><i /></div>
          <div className="ex-conn">CONNEXION…</div>
        </div>
      )}
      {phase === 'result' && (
        <div className={`ex-result r${best}`}>
          <div className="ex-grid">
            {drops.map((d, i) => {
              const it = byId(d.id);
              if (!it) return null;
              return (
                <div key={i} className={`ex-card r${it.rarity} ${d.dup ? 'dup' : ''} k-${it.kind}`} style={{ animationDelay: `${getSettings().reduceMotion ? 0 : i * 0.13}s` }}>
                  {!d.dup && <em className="ex-new">NEW!</em>}
                  <div className="ex-art"><ItemArt it={it} size={n === 1 ? 110 : 76} /></div>
                  <b>{it.name}</b>
                  <small>{KIND_LABEL[it.kind]}</small>
                  <span className="ex-star">{STARS(it.rarity)}</span>
                  {d.dup && <span className="ex-dup">Déjà possédé · +1 ✦</span>}
                </div>
              );
            })}
          </div>
          {refund > 0 && <p className="muted small ex-refund">Doublons convertis : +{refund} Enkephalin.</p>}
          <div className="ex-actions">
            <button className="lb-btn" onClick={() => setPhase('idle')}>Retour</button>
            <button className="lb-btn" disabled={!can(n)} onClick={() => ask(n)}>Extraire encore{n === 10 ? ' ×10' : ''}</button>
          </div>
        </div>
      )}
      {(phase === 'idle' || phase === 'confirm') && (
        <div className="ex-layout">
          <div className="ex-side">
            <div className="ex-tab on"><small>BANNIÈRE</small><b>Invocation</b></div>
            <div className="ex-tab off"><small>BIENTÔT</small><b>Extraction ciblée</b></div>
          </div>
          <div className="ex-main">
            <div className="ex-banner">
              <div className="ex-bn-title"><small>MULTIVERSAL CLASHING ARENA</small><h2>INVOCATION</h2><span>Images de profil · Skins · Décorations de bannière</span></div>
              <div className="ex-res">
                <span><img src={asset('ui/enk.png')} alt="Enkephalin" /><b>{enk}</b></span>
                <span><img src={asset('ui/module.png')} alt="Modules" /><b>{modules}</b></span>
              </div>
              <div className="ex-rates">
                <div className="r3"><b>★★★</b>5 %<small>{count(3)} objets</small></div>
                <div className="r2"><b>★★</b>25 %<small>{count(2)} objets</small></div>
                <div className="r1"><b>★</b>70 %<small>{count(1)} objets</small></div>
              </div>
              <ul className="ex-notes">
                <li>Extraire ×10 coûte 1 Enkephalin Module (= 20 Enkephalin). Au moins un objet ★★ ou mieux est garanti.</li>
                <li>Extraire ×1 coûte 2 Enkephalin.</li>
                <li>Un doublon est converti en 1 Enkephalin.</li>
              </ul>
              {err && <div className="error">{err}</div>}
              <div className="ex-btns">
                <button className="lb-btn" disabled={!can(1) || phase === 'confirm'} onClick={() => ask(1)}>Extraire ×1 <span className="cost"><img src={asset('ui/enk.png')} alt="" />2</span></button>
                <button className="lb-btn big" disabled={!can(10) || phase === 'confirm'} onClick={() => ask(10)}>Extraire ×10 <span className="cost"><img src={asset('ui/module.png')} alt="" />1</span></button>
              </div>
              {p && !can(10) && <p className="muted small">Convertis de l’Enkephalin en Module dans l’écran Enkephalin (touche la plaque du menu).</p>}
            </div>
          </div>
        </div>
      )}
      {phase === 'confirm' && (
        <div className="ex-modal" onClick={() => setPhase('idle')}>
          <div className="ex-dlg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Procéder à l’extraction ?</h3>
            <p>{n === 10 ? 'Dépenser 1 Enkephalin Module pour une extraction ×10 ?' : 'Dépenser 2 Enkephalin pour une extraction ×1 ?'}</p>
            <div className="ex-after">
              {n === 10 ? <><img src={asset('ui/module.png')} alt="" /> {modules} ▸ <b>{modules - 1}</b></> : <><img src={asset('ui/enk.png')} alt="" /> {enk} ▸ <b>{enk - 2}</b></>}
            </div>
            <div className="ex-actions">
              <button className="lb-btn" onClick={() => setPhase('idle')}>✕ Annuler</button>
              <button className="lb-btn" onClick={() => void run()}>✓ Confirmer</button>
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}

/** Aperçu d'une bannière équipée (fond de carte de profil). */
export function useDecoUrl(deco: string | null | undefined): string | null {
  const cat = useCatalog();
  const it = deco ? cat.find((i) => i.id === deco) : null;
  return it?.file ? asset(`decos/${it.file}`) : null;
}
