import { useCallback, useEffect, useRef, useState } from 'react';
import { SKINS, SKIN_ITEMS } from '../data/skins';
import { ALL_CHARACTERS } from '../data';
import { extractItems, loadInventory, useAccount, useCatalog } from '../net/account';
import type { Drop, ShopItem } from '../net/account';
import { supabaseConfigured } from '../net/supabaseTransport';
import { Screen } from './Screens';
import { Avatar } from './Profile';
import { useEnkInfo } from './Menu';
import { getSettings } from './settings';
import { asset } from './sprites';

/** Rareté : icônes d'ID (I, II, III). */
const Rarity = ({ r }: { r: number }) => <img className="rar-ico" src={asset(`ui/rarity${r}.webp`)} alt={`Rareté ${r}`} draggable={false} />;
const KIND_LABEL: Record<ShopItem['kind'], string> = { pfp: 'Image de profil', skin: 'Skin', deco: 'Décoration de bannière' };

/** Visuel d'un objet : image de profil, bannière ou skin (placeholder tant qu'il n'y a pas d'image). */
export function ItemArt({ it, size = 64 }: { it: ShopItem; size?: number }) {
  if (it.kind === 'pfp') return <Avatar id={`item:${it.id}`} size={size} />;
  if (it.kind === 'deco') return <img className="deco-img" src={asset(`decos/${it.file}`)} alt="" draggable={false} loading="lazy" />;
  const set = SKINS[SKIN_ITEMS[it.id]];
  if (set) return <div className="item-skin" style={{ width: size, height: size }}><img src={asset(set.idle.f)} alt={set.name} draggable={false} className={set.pixel ? "px" : ""} style={{ height: Math.round(set.idle.h * size * 0.9 / Math.max(set.idle.h, set.idle.w * 0.9)) }} /></div>;
  const ch = ALL_CHARACTERS.find((c) => c.id === it.char_id);
  return <div className="skin-ph">{ch ? <Avatar id={`char:${ch.id}`} size={size} /> : '?'}<span>SKIN</span></div>;
}

type Phase = 'idle' | 'confirm' | 'anim' | 'burst' | 'reveal' | 'result';
type Kind = ShopItem['kind'];
const BANNERS: { kind: Kind; title: string; tag: string; sub: string; ranked: boolean }[] = [
  { kind: 'pfp', title: 'Images de profil', tag: 'BANNIÈRE 1', sub: 'Tous les portraits, au même taux', ranked: false },
  { kind: 'deco', title: 'Bannières de profil', tag: 'BANNIÈRE 2', sub: 'Décorations de ta carte de profil', ranked: true },
  { kind: 'skin', title: 'Skins', tag: 'BANNIÈRE 3', sub: 'Skins animés Limbus', ranked: true },
];

export function ExtractionScreen({ onBack }: { onBack: () => void }) {
  const { profile: p, status } = useAccount();
  const cat = useCatalog();
  const E = useEnkInfo();
  const [kind, setKind] = useState<Kind>('pfp');
  const [phase, setPhase] = useState<Phase>('idle');
  const [n, setN] = useState<1 | 10>(10);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [refund, setRefund] = useState(0);
  const [err, setErr] = useState('');
  const [peek, setPeek] = useState(false);
  const [idx, setIdx] = useState(0);
  const lock = useRef(false);
  // Objets déjà possédés : affichés avec un ✅ dans la liste des taux.
  const [owned, setOwned] = useState<string[]>([]);
  const refreshOwned = useCallback(() => { void loadInventory().then(setOwned).catch(() => undefined); }, []);
  useEffect(() => { if (p) refreshOwned(); }, [p?.id, refreshOwned]); // eslint-disable-line react-hooks/exhaustive-deps
  const has = (id: string) => owned.includes(id);
  const B = BANNERS.find((b) => b.kind === kind) ?? BANNERS[0];
  const pool = cat.filter((i) => i.gacha && i.kind === kind);
  const empty = pool.length === 0;
  const byId = (id: string) => cat.find((i) => i.id === id);
  const modules = E?.modules ?? 0;
  const enk = E?.enk ?? 0;
  const can = (k: 1 | 10) => !!p && !empty && (k === 10 ? modules >= 1 : enk >= 2);

  const ask = (k: 1 | 10) => { setN(k); setErr(''); setPhase('confirm'); };
  const run = async () => {
    if (lock.current) return;            // un double clic ne lance qu'une seule extraction
    lock.current = true; setErr('');
    setPhase('anim');
    const t0 = Date.now();
    try {
      const r = await extractItems(n, kind);
      if (typeof r === 'string') { setErr(r); setPhase('idle'); return; }
      const wait = getSettings().reduceMotion ? 0 : Math.max(0, 2600 - (Date.now() - t0));
      await new Promise((ok) => setTimeout(ok, wait));
      setDrops(r.items); setRefund(r.refund); setIdx(0); refreshOwned();
      if (getSettings().reduceMotion) { setPhase('result'); return; }
      setPhase('burst');
      await new Promise((ok) => setTimeout(ok, 1100));
      setPhase('reveal');
    } catch { setErr('Erreur réseau, réessaie.'); setPhase('idle'); }
    finally { lock.current = false; }
  };

  // Révélation : une carte à la fois (clic = suivante, sinon automatique), « Passer » = grille finale.
  useEffect(() => {
    if (phase !== 'reveal') return;
    const t = setTimeout(() => { if (idx + 1 >= drops.length) setPhase('result'); else setIdx(idx + 1); }, drops.length === 1 ? 2600 : 1500);
    return () => clearTimeout(t);
  }, [phase, idx, drops.length]);
  const nextCard = () => { if (idx + 1 >= drops.length) setPhase('result'); else setIdx(idx + 1); };

  const best = drops.reduce((m, d) => Math.max(m, byId(d.id)?.rarity ?? 1), 1);
  const count = (r: number) => pool.filter((i) => i.rarity === r).length;

  return (
    <Screen title="Extraction" sub={`Invocation · ${B.title}`} onBack={onBack} wide>
      {(!supabaseConfigured() || status === 'out') && <div className="notice">Connecte-toi (Profil) pour extraire. Le tirage et le paiement sont gérés côté serveur.</div>}
      {phase === 'anim' && (
        <div className="ex-anim" role="status" aria-label="Extraction en cours">
          <div className="ex-rays" />
          <div className="ex-ring r-a" /><div className="ex-ring r-b" /><div className="ex-ring r-c" />
          <div className="ex-orb"><i /><i /><i /></div>
          <div className="ex-sparks">{Array.from({ length: 18 }, (_, i) => <u key={i} style={{ ['--a' as string]: `${i * 20}deg`, ['--d' as string]: `${(i % 6) * 0.25}s` }} />)}</div>
          <div className="ex-conn">EXTRACTION…</div>
        </div>
      )}
      {phase === 'burst' && <div className={`ex-burst r${best}`} aria-hidden="true"><i /><i /></div>}
      {phase === 'reveal' && (() => {
        const d = drops[idx]; const it = d && byId(d.id);
        if (!d || !it) return null;
        return (
          <div className={`ex-reveal r${it.rarity}`} onClick={nextCard} role="dialog" aria-label="Résultat de l'extraction">
            <div className="ex-rv-rays" />
            <button className="lb-btn ex-skip" onClick={(e) => { e.stopPropagation(); setPhase('result'); }}>Passer ▸▸</button>
            <div className="ex-rv-count">{idx + 1} / {drops.length}</div>
            <div className="ex-rv-card" key={idx}>
              {!d.dup && <em className="ex-new">NEW!</em>}
              <div className="ex-rv-art"><ItemArt it={it} size={it.kind === 'deco' ? 220 : 170} /></div>
              {B.ranked && <span className="ex-rv-rar"><Rarity r={it.rarity} /></span>}
              <b>{it.name}</b>
              <small>{KIND_LABEL[it.kind]}</small>
              {d.dup && <span className="ex-dup">Déjà possédé · +1 ✦</span>}
            </div>
            <div className="ex-rv-hint">Touche pour continuer</div>
          </div>
        );
      })()}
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
                  {B.ranked && <span className="ex-star"><Rarity r={it.rarity} /></span>}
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
            {BANNERS.map((b) => <button key={b.kind} className={`ex-tab ${kind === b.kind ? 'on' : ''}`} onClick={() => setKind(b.kind)}><small>{b.tag}</small><b>{b.title}</b></button>)}
          </div>
          <div className="ex-main">
            <div className="ex-banner">
              <div className="ex-bn-title"><small>MULTIVERSAL CLASHING ARENA</small><h2>{B.title.toUpperCase()}</h2><span>{B.sub}</span></div>
              <div className="ex-res">
                <span><img src={asset('ui/enk.png')} alt="Enkephalin" /><b>{enk}</b></span>
                <span><img src={asset('ui/module.png')} alt="Modules" /><b>{modules}</b></span>
              </div>
              {empty ? <div className="ex-empty">Cette bannière est vide pour l’instant : les skins arriveront plus tard.</div>
                : B.ranked ? (
                  <div className="ex-rates">
                    <div className="r3"><b><Rarity r={3} /></b>5 %<small>{count(3)} objets</small></div>
                    <div className="r2"><b><Rarity r={2} /></b>25 %<small>{count(2)} objets</small></div>
                    <div className="r1"><b><Rarity r={1} /></b>70 %<small>{count(1)} objets</small></div>
                  </div>
                ) : <div className="ex-rates"><div><b>TOUS</b>même taux<small>{pool.length} objets, 1 chance sur {pool.length} chacun</small></div></div>}
              <ul className="ex-notes">
                <li>Extraire ×10 coûte 1 Enkephalin Module (= 20 Enkephalin). {B.ranked ? ' Au moins un objet de rareté II ou plus est garanti.' : ''}</li>
                <li>Extraire ×1 coûte 2 Enkephalin.</li>
                <li>Un doublon est converti en 1 Enkephalin.</li>
              </ul>
              {err && <div className="error">{err}</div>}
              {!empty && <button className="lb-btn ex-peek-btn" onClick={() => setPeek(true)}>Voir tout le contenu et les taux</button>}
              <div className="ex-btns">
                <button className="lb-btn" disabled={!can(1) || phase === 'confirm'} onClick={() => ask(1)}>Extraire ×1 <span className="cost"><img src={asset('ui/enk.png')} alt="" />2</span></button>
                <button className="lb-btn big" disabled={!can(10) || phase === 'confirm'} onClick={() => ask(10)}>Extraire ×10 <span className="cost"><img src={asset('ui/module.png')} alt="" />1</span></button>
              </div>
              {p && !can(10) && <p className="muted small">Convertis de l’Enkephalin en Module dans l’écran Enkephalin (touche la plaque du menu).</p>}
            </div>
          </div>
        </div>
      )}
      {peek && (
        <div className="ex-modal" onClick={() => setPeek(false)}>
          <div className="ex-dlg ex-peek" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{B.title} — contenu et taux</h3>
            {p && <p className="small own-count">✅ {pool.filter((i) => has(i.id)).length} / {pool.length} possédés</p>}
            <p className="muted small">{B.ranked
              ? 'Rareté III : 5 % · II : 25 % · I : 70 % (au moins une rareté II ou plus garantie sur un ×10). Une rareté sans objet dans la bannière est remplacée par un tirage au hasard parmi tous les objets. Doublon = 1 Enkephalin.'
              : 'Tous les objets ont exactement le même taux. Doublon = 1 Enkephalin.'}</p>
            {[3, 2, 1].map((r) => {
              const items = pool.filter((i) => i.rarity === r);
              if (!items.length) return null;
              const emptyRate = B.ranked ? [[3, 5], [2, 25], [1, 70]].filter(([q]) => !count(q)).reduce((a, [, x]) => a + x, 0) : 0;
              const per = B.ranked ? ({ 3: 5, 2: 25, 1: 70 } as Record<number, number>)[r] / items.length + emptyRate / pool.length : 100 / pool.length;
              return (
                <section key={r} className="ex-peek-grp">
                  <h4><Rarity r={r} /> <small>{items.length} objets</small></h4>
                  <div className="ex-peek-grid">
                    {items.map((it) => (
                      <div key={it.id} className={`ex-peek-it ${has(it.id) ? 'owned' : ''}`}>{has(it.id) && <i className="own-v" title="Déjà possédé">✅</i>}<ItemArt it={it} size={56} /><b>{it.name}</b><small>{it.kind === 'skin' && ALL_CHARACTERS.find((c) => c.id === it.char_id)?.name ? ALL_CHARACTERS.find((c) => c.id === it.char_id)?.name + ' · ' : ''}{per.toFixed(per < 1 ? 2 : 1)} %</small></div>
                    ))}
                  </div>
                </section>
              );
            })}
            <div className="ex-actions"><button className="lb-btn" onClick={() => setPeek(false)}>Fermer</button></div>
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
