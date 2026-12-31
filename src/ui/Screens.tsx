import { useCallback, useEffect, useRef, useState } from 'react';
import { STAGES } from '../data/stages';
import { ALL_CHARACTERS } from '../data';
import { CATEGORIES, NO_TRACK, RANDOM_TRACK, TRACKS } from '../data/tracks';
import { buyItem, claimMail, craftModules, equipDeco, equipSkin, imageToWebp, loadInventory, loadMails, logout, readMail, saveProfile, syncEnk, uploadPfp, useAccount, useCatalog } from '../net/account';
import type { Mail } from '../net/account';
import { supabaseConfigured } from '../net/supabaseTransport';
import { Avatar } from './Profile';
import { ItemArt } from './Extraction';
import { previewTrack } from './music';
import { setRadioChoice, useRadio } from './radio';
import { getVol, isMuted, setMuted, setVol } from './sfx';
import { resetSettings, setSetting, useSettings } from './settings';
import { fmtClock, useEnk, useEnkInfo } from './Menu';
import { asset } from './sprites';
import { MODULE_COST } from '../data/levels';

export type View = 'menu' | 'sinners' | 'profile' | 'inventory' | 'mail' | 'radio' | 'settings' | 'enkephalin' | 'extraction' | 'dispense';

/** Cadre commun des sections (titre, retour, fond Limbus). */
export function Screen({ title, sub, onBack, children, wide }: { title: string; sub?: string; onBack: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="lb">
      <div className={`scr ${wide ? 'wide' : ''}`}>
        <div className="scr-head"><button className="lb-btn small" onClick={onBack}>◀ Retour</button><h2>{title}</h2>{sub && <span className="scr-sub">{sub}</span>}</div>
        {children}
      </div>
    </div>
  );
}
const Toggle = ({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) => (
  <div className="set-row"><div><b>{label}</b>{hint && <small>{hint}</small>}</div><button className={`tgl ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><i /></button></div>
);

// ---------------- Radio ----------------
export function RadioScreen({ onBack }: { onBack: () => void }) {
  const prefs = useRadio();
  const { profile } = useAccount();
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => () => previewTrack(null), []);
  return (
    <Screen title="Radio" sub="Choisis la musique de chaque moment. Tes choix sont gardés sur ton compte." onBack={() => { previewTrack(null); onBack(); }}>
      {CATEGORIES.map((c) => (
        <div key={c.id} className="lb-card">
          <h3>{c.label}<small>{c.desc}</small></h3>
          <div className="radio-list">
            {<div className={`radio-item ${prefs[c.id] === RANDOM_TRACK ? 'on' : ''}`}><button className="radio-pick" onClick={() => setRadioChoice(c.id, RANDOM_TRACK, !!profile)}>{prefs[c.id] === RANDOM_TRACK ? '◉' : '○'} 🔀 Aléatoire ({c.id === 'battle' ? 'musiques de combat' : 'toutes les musiques'})</button></div>}
            {TRACKS.map((t) => (
              <div key={t.id} className={`radio-item ${prefs[c.id] === t.id ? 'on' : ''}`}>
                <button className="radio-pick" onClick={() => setRadioChoice(c.id, t.id, !!profile)}>{prefs[c.id] === t.id ? '◉' : '○'} {t.name}</button>
                <button className="lb-btn small" title="Écouter" onClick={() => { const n = playing === t.id ? null : t.id; setPlaying(n); previewTrack(n); }}>{playing === t.id ? '■' : '▶'}</button>
              </div>
            ))}
            <div className={`radio-item ${prefs[c.id] === NO_TRACK ? 'on' : ''}`}><button className="radio-pick" onClick={() => setRadioChoice(c.id, NO_TRACK, !!profile)}>{prefs[c.id] === NO_TRACK ? '◉' : '○'} Silence</button></div>
          </div>
        </div>
      ))}
      <p className="muted small">Toutes les musiques sont disponibles dans chaque contexte.</p>
    </Screen>
  );
}

// ---------------- Enkephalin ----------------
export function EnkephalinScreen({ onBack, onNav }: { onBack: () => void; onNav: (v: View) => void }) {
  const { profile: p, status } = useAccount();
  const E = useEnkInfo();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { if (p) void syncEnk(); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const craft = async (n: number) => {
    if (lock.current || !E) return;
    if (E.enk < MODULE_COST * n) { setMsg({ ok: false, t: `Il te manque ${MODULE_COST * n - E.enk} Enkephalin (${MODULE_COST} par module).` }); return; }
    lock.current = true; setBusy(true);
    const err = await craftModules(n).finally(() => { lock.current = false; setBusy(false); });
    setMsg(err ? { ok: false, t: err } : { ok: true, t: `${n} Enkephalin Module${n > 1 ? 's' : ''} fabriqué${n > 1 ? 's' : ''} ! (−${MODULE_COST * n} Enkephalin)` });
  };
  return (
    <Screen title="Enkephalin" sub="+1 toutes les 5 minutes, même hors ligne" onBack={onBack}>
      {!p || !E ? (
        <div className="lb-card"><div className="muted">{status === 'loading' ? 'Connexion…' : 'Connecte-toi pour avoir ta réserve d’Enkephalin.'}</div>{supabaseConfigured() && status !== 'loading' && <button className="lb-btn" style={{ marginTop: 10 }} onClick={() => onNav('profile')}>Se connecter</button>}</div>
      ) : <>
        <div className="lb-card enk-panel">
          <div className="enk-big">
            <img src={asset('ui/enk.png')} alt="" /><div><small>ENKEPHALIN</small><b>{E.enk}<em> / {E.max}</em></b></div>
            <div className="enk-mod"><img src={asset('ui/module.png')} alt="" /><div><small>MODULES</small><b>{E.modules}</b></div></div>
          </div>
          <div className="enk-gauge big"><i style={{ width: `${Math.min(100, (E.enk / E.max) * 100)}%` }} /><span>{E.enk} / {E.max}</span></div>
          <div className="enk-timer">{E.full ? 'Réserve pleine — la régénération est à l’arrêt.' : <>Prochain Enkephalin dans <b>{fmtClock(E.nextMs)}</b></>}</div>
        </div>
        <div className="lb-card">
          <h3>Fabrication<small>{MODULE_COST} Enkephalin = 1 Enkephalin Module</small></h3>
          <div className="enk-craft">
            <button className="lb-btn big" disabled={busy} onClick={() => void craft(1)}>Convertir en Enkephalin Module</button>
            <button className="lb-btn small" disabled={busy || E.craftable < 2} onClick={() => void craft(E.craftable)}>Tout convertir ({E.craftable})</button>
          </div>
          {msg && <div className={msg.ok ? 'pf-msg' : 'error'} role="status">{msg.t}</div>}
          <p className="muted small">Capacité : 130 au niveau 1, +1 à chaque niveau. Quand la jauge est pleine, elle ne se remplit plus : pense à convertir avant d’y arriver.</p>
        </div>
      </>}
    </Screen>
  );
}

// ---------------- Inventaire ----------------
export function InventoryScreen({ onBack }: { onBack: () => void }) {
  const { profile: p, status } = useAccount();
  const cat = useCatalog();
  const enk = useEnk();
  const [tab, setTab] = useState<'pfp' | 'skin' | 'deco'>('pfp');
  const [owned, setOwned] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const refresh = useCallback(() => { void loadInventory().then(setOwned).catch(() => undefined); }, []);
  useEffect(() => { if (p) refresh(); }, [p?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const flash = (m: string | null) => { setMsg(m ?? 'Équipé !'); setTimeout(() => setMsg(''), 2000); };
  const equipPfp = (id: string) => { if (!p) { flash('Connecte-toi pour équiper.'); return; } void saveProfile({ avatar: id }).then(flash); };
  const ownedPfps = cat.filter((i) => i.kind === 'pfp' && owned.includes(i.id));
  const skins = cat.filter((i) => i.kind === 'skin');
  const decos = cat.filter((i) => i.kind === 'deco' && owned.includes(i.id));
  const legacy = p?.avatar.startsWith('img:') ? p.avatar : null;
  return (
    <Screen title="Inventaire" sub={p ? `${enk} Enkephalin` : undefined} onBack={onBack}>
      {status === 'out' && supabaseConfigured() && <div className="notice">Connecte-toi (Profil) pour garder et équiper tes objets. Les images de base restent visibles ici.</div>}
      <div className="lb-tabs">
        <button className={tab === 'pfp' ? 'on' : ''} onClick={() => setTab('pfp')}>Images de profil</button>
        <button className={tab === 'skin' ? 'on' : ''} onClick={() => setTab('skin')}>Skins</button>
        <button className={tab === 'deco' ? 'on' : ''} onClick={() => setTab('deco')}>Bannières</button>
        {msg && <span className="pf-msg">{msg}</span>}
      </div>
      {tab === 'pfp' && (
        <div className="lb-card">
          <h3>Images de profil<small>{ALL_CHARACTERS.length + ownedPfps.length + (legacy ? 1 : 0)} débloquées</small></h3>
          <div className="inv-grid">
            {ALL_CHARACTERS.map((c) => <button key={c.id} className={p?.avatar === `char:${c.id}` ? 'on' : ''} title={c.name} onClick={() => equipPfp(`char:${c.id}`)}><Avatar id={`char:${c.id}`} size={64} /></button>)}
            {legacy && <button className="on" title="Portrait actuel" onClick={() => equipPfp(legacy)}><Avatar id={legacy} size={64} /></button>}
            {ownedPfps.map((i) => <button key={i.id} className={p?.avatar === `item:${i.id}` ? 'on' : ''} title={i.name} onClick={() => equipPfp(`item:${i.id}`)}><Avatar id={`item:${i.id}`} size={64} /></button>)}
          </div>
          {!ownedPfps.length && <p className="muted small">Les autres images de profil s’obtiennent dans l’onglet Extraction (Invocation).</p>}
        </div>
      )}
      {tab === 'deco' && (
        <div className="lb-card">
          <h3>Décorations de bannière<small>visibles sur ton profil et ta plaque</small></h3>
          <div className="deco-grid">
            <button className={!p?.deco ? 'on' : ''} onClick={() => void equipDeco(null).then(flash)}><div className="deco-none">Aucune</div></button>
            {decos.map((d) => <button key={d.id} className={p?.deco === d.id ? 'on' : ''} title={d.name} onClick={() => void equipDeco(d.id).then(flash)}><ItemArt it={d} /><span>{d.name}</span></button>)}
          </div>
          {!decos.length && <p className="muted">Aucune décoration pour l’instant : elles s’obtiennent dans l’onglet Extraction (Invocation).</p>}
        </div>
      )}
      {tab === 'skin' && (
        <div className="lb-card">
          <h3>Skins<small>{skins.filter((s) => owned.includes(s.id)).length}/{skins.length} possédés · un skin équipé par Sinner</small></h3>
          {!skins.length && <div className="muted">Aucun skin n’existe pour l’instant.</div>}
          {ALL_CHARACTERS.filter((c) => skins.some((s) => s.char_id === c.id)).map((c) => {
            const all = skins.filter((s) => s.char_id === c.id);
            const eq = p?.skins?.[c.id] ?? null;
            return (
              <div key={c.id} className="skin-block">
                <div className="skin-head"><Avatar id={`char:${c.id}`} size={34} /><b>{c.name}</b><small>{all.filter((s) => owned.includes(s.id)).length}/{all.length}</small></div>
                <div className="skin-cards">
                  <button className={`skin-card ${!eq ? 'on' : ''}`} onClick={() => void equipSkin(c.id, null).then(flash)}>
                    <div className="skin-prev"><Avatar id={`char:${c.id}`} size={72} /></div><span>Par défaut</span>{!eq && <i className="skin-eq">ÉQUIPÉ</i>}
                  </button>
                  {all.map((s) => {
                    const has = owned.includes(s.id);
                    return (
                      <button key={s.id} disabled={!has} className={`skin-card r${s.rarity} ${eq === s.id ? 'on' : ''} ${has ? '' : 'locked'}`} title={has ? s.name : 'Non possédé — Extraction'} onClick={() => void equipSkin(c.id, s.id).then(flash)}>
                        <div className="skin-prev"><ItemArt it={s} size={72} /></div><span>{s.name}</span>
                        {eq === s.id && <i className="skin-eq">ÉQUIPÉ</i>}{!has && <i className="skin-lock">🔒</i>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Screen>
  );
}

// ---------------- Envoi d'une image de profil ----------------
function PfpUploader({ onDone }: { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [prev, setPrev] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => () => { if (prev) URL.revokeObjectURL(prev); }, [prev]);
  const pick = (f: File | null) => {
    setFile(f); setMsg('');
    if (!f) { setPrev(null); return; }
    void imageToWebp(f, 128).then((b) => setPrev(URL.createObjectURL(b))).catch(() => { setPrev(null); setMsg('Image illisible.'); });
  };
  const send = async () => {
    if (!file || !name.trim()) return;
    setBusy(true);
    const m = await uploadPfp(file, name.trim());
    setBusy(false); setMsg(m);
    if (m.startsWith('Ajoutée')) { setFile(null); setPrev(null); setName(''); onDone(); }
  };
  return (
    <div className="lb-card">
      <h3>Proposer une image de profil<small>convertie en webp, ajoutée à la Dispense pour tous · 3 par jour</small></h3>
      <div className="pfp-up">
        <div className="pf-avatar" style={{ width: 72, height: 72 }}>{prev ? <img src={prev} alt="" /> : <span>?</span>}</div>
        <div className="pfp-up-form">
          <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <input type="text" maxLength={30} placeholder="Nom de l’image" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="lb-btn small" disabled={busy || !file || !name.trim()} onClick={() => void send()}>{busy ? 'Envoi…' : 'Envoyer'}</button>
          {msg && <span className="pf-msg">{msg}</span>}
        </div>
      </div>
      <p className="muted small">Image carrée recommandée (recadrée au centre). Pas de contenu choquant ni de droits d’auteur douteux : les images sont visibles par tous les joueurs.</p>
    </div>
  );
}

// ---------------- Dispense (boutique) ----------------
export function DispenseScreen({ onBack }: { onBack: () => void }) {
  const { profile: p, status } = useAccount();
  const cat = useCatalog();
  const mods = useEnkInfo()?.modules ?? 0;
  const cost = (price: number) => (price <= 0 ? 0 : Math.max(1, Math.ceil(price / 5)));
  const [owned, setOwned] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const refresh = useCallback(() => { void loadInventory().then(setOwned).catch(() => undefined); }, []);
  useEffect(() => { if (p) refresh(); }, [p?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const shop = cat.filter((i) => (!i.gacha || i.kind === 'skin') && !owned.includes(i.id)).sort((a, b) => (a.kind === 'skin' ? 0 : 1) - (b.kind === 'skin' ? 0 : 1) || b.rarity - a.rarity || a.price - b.price);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2000); };
  return (
    <Screen title="Dispense" sub={p ? `${mods} Module${mods > 1 ? 's' : ''}` : undefined} onBack={onBack}>
      {status === 'out' && supabaseConfigured() && <div className="notice">Connecte-toi (Profil) pour acheter.</div>}
      {p && supabaseConfigured() && <PfpUploader onDone={refresh} />}
      <div className="lb-card">
        <h3>Dispense{msg && <small className="pf-msg">{msg}</small>}</h3>
        {!shop.length && <div className="muted">Rien en vente pour l’instant. Les objets arriveront ici.</div>}
        <div className="shop-grid">
          {shop.map((i) => (
            <div key={i.id} className="shop-item">
              <ItemArt it={i} />
              <b>{i.name}</b><span className="muted small">{i.kind === 'skin' ? `Skin ${'★'.repeat(i.rarity)} · ${ALL_CHARACTERS.find((c) => c.id === i.char_id)?.name ?? ''}` : i.kind === 'deco' ? 'Bannière de profil' : 'Image de profil'}</span>
              <button className="lb-btn small" disabled={!p || mods < cost(i.price)} onClick={() => void buyItem(i.id).then((m) => { flash(m); refresh(); })}>{cost(i.price)} Module{cost(i.price) > 1 ? 's' : ''}</button>
            </div>
          ))}
        </div>
      </div>
    </Screen>
  );
}

// ---------------- Courrier ----------------
export function MailScreen({ onBack }: { onBack: () => void }) {
  const { profile: p, status } = useAccount();
  const [mails, setMails] = useState<Mail[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => { void loadMails().then(setMails).catch(() => setMails([])); }, []);
  useEffect(() => { if (p) load(); else setMails([]); }, [p?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = mails?.find((x) => x.id === open) ?? null;
  const show = (x: Mail) => { setOpen(x.id); if (!x.read) void readMail(x.id).then(load); };
  return (
    <Screen title="Courrier" sub="Annonces, récompenses et cadeaux" onBack={onBack}>
      {status === 'out' && supabaseConfigured() && <div className="notice">Connecte-toi (Profil) pour recevoir ton courrier.</div>}
      <div className="mail-cols">
        <div className="lb-card mail-list">
          {mails === null && <div className="muted">Chargement…</div>}
          {mails && !mails.length && <div className="muted">Aucun courrier pour l’instant.</div>}
          {mails?.map((x) => (
            <button key={x.id} className={`mail-row ${open === x.id ? 'on' : ''} ${x.read ? '' : 'new'}`} onClick={() => show(x)}>
              <span>{x.read ? '✉' : '✦'}</span><div><b>{x.title}</b><small>{new Date(x.created_at).toLocaleDateString('fr-FR')}{(x.enk > 0 || x.item_id) && !x.claimed ? ' · 🎁 récompense' : ''}</small></div>
            </button>
          ))}
          <button className="lb-btn small" onClick={load}>↻ Actualiser</button>
        </div>
        <div className="lb-card mail-view">
          {!m && <div className="muted">Sélectionne un courrier.</div>}
          {m && <>
            <h3>{m.title}</h3>
            <p className="mail-body">{m.body}</p>
            {(m.enk > 0 || m.item_id) && (
              <div className="mail-reward">
                <span>🎁 {m.enk > 0 && `${m.enk} Enkephalin`}{m.enk > 0 && m.item_id && ' + '}{m.item_id && 'un objet'}</span>
                <button className="lb-btn" disabled={m.claimed} onClick={() => void claimMail(m.id).then((r) => { setMsg(r); load(); void syncEnk(); })}>{m.claimed ? 'Récupérée' : 'Récupérer'}</button>
              </div>
            )}
            {msg && <div className="pf-msg">{msg}</div>}
          </>}
        </div>
      </div>
    </Screen>
  );
}

// ---------------- Paramètres ----------------
type Cat = 'audio' | 'display' | 'game' | 'account' | 'about';
const CATS: { id: Cat; label: string }[] = [{ id: 'audio', label: 'Audio' }, { id: 'display', label: 'Affichage' }, { id: 'game', label: 'Partie' }, { id: 'account', label: 'Compte' }, { id: 'about', label: 'À propos' }];
/** Galerie des décors de combat (miniatures chargées à la demande). */
function StagePicker({ onClose }: { onClose: () => void }) {
  const cur = useSettings().stage;
  return (
    <div className="ex-modal" onClick={onClose}>
      <div className="stg-dlg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="stg-head"><b>Décor de combat</b><button className="lb-btn small" onClick={onClose}>Fermer</button></div>
        <div className="stg-grid">
          {STAGES.map((id) => (
            <button key={id} className={cur === id ? 'on' : ''} onClick={() => { setSetting('stage', id); onClose(); }} title={id}>
              <img src={asset(`stages/t/${id}.webp`)} alt={id} loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsScreen({ onBack, onNav }: { onBack: () => void; onNav: (v: View) => void }) {
  const [cat, setCat] = useState<Cat>('audio');
  const [pickStage, setPickStage] = useState(false);
  const s = useSettings();
  const { profile: p, status } = useAccount();
  const [, force] = useState(0);
  const bump = () => force((n) => n + 1);
  return (
    <Screen title="Paramètres" onBack={onBack}>
      <div className="set-cols">
        <nav className="set-nav">{CATS.map((c) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.label}</button>)}</nav>
        <div className="lb-card set-body">
          {cat === 'audio' && <>
            <h3>Audio</h3>
            <Toggle on={!isMuted()} label="Son activé" hint="Coupe ou rétablit toute la musique et tous les effets." onChange={(v) => { setMuted(!v); bump(); }} />
            <div className="set-row"><div><b>Musique</b></div><input type="range" min={0} max={100} value={Math.round(getVol('music') * 100)} onChange={(e) => { setVol('music', +e.target.value / 100); bump(); }} /></div>
            <div className="set-row"><div><b>Effets sonores</b><small>Pièces, clashes, Stagger…</small></div><input type="range" min={0} max={100} value={Math.round(getVol('sfx') * 100)} onChange={(e) => { setVol('sfx', +e.target.value / 100); bump(); }} /></div>
            <div className="set-row"><div><b>Radio</b><small>Choisir la musique du menu, des bans et du combat.</small></div><button className="lb-btn small" onClick={() => onNav('radio')}>Ouvrir</button></div>
          </>}
          {cat === 'display' && <>
            <h3>Affichage</h3>
            <Toggle on={s.reduceMotion} label="Animations réduites" hint="Coupe les animations des menus (annonces, transitions). Le combat n’est pas concerné." onChange={(v) => setSetting('reduceMotion', v)} />
            <Toggle on={s.compact} label="Interface compacte" hint="Réduit les marges et la taille des cadres, pratique sur petit écran." onChange={(v) => setSetting('compact', v)} />
          </>}
          {cat === 'game' && <>
            <h3>Partie</h3>
            <div className="set-row"><div><b>Décor de combat</b><small>{s.stage === 'random' ? 'Aléatoire à chaque combat (le même pour les deux joueurs).' : s.stage === 'none' ? 'Aucun décor (fond d’origine).' : 'Décor choisi, fixe sur cet appareil.'}</small></div><div className="set-btns"><button className={`chip ${s.stage === 'random' ? 'on' : ''}`} onClick={() => setSetting('stage', 'random')}>Aléatoire</button><button className={`chip ${s.stage === 'none' ? 'on' : ''}`} onClick={() => setSetting('stage', 'none')}>Aucun</button><button className={`chip ${s.stage !== 'random' && s.stage !== 'none' ? 'on' : ''}`} onClick={() => setPickStage(true)}>Choisir…</button></div></div>
            <Toggle on={s.confirmLeave} label="Confirmer avant de quitter une partie" hint="Évite de perdre une partie en cours par un clic malheureux." onChange={(v) => setSetting('confirmLeave', v)} />
          </>}
          {cat === 'account' && <>
            <h3>Compte</h3>
            {p ? <>
              <div className="set-row"><div><b>{p.username}</b><small>Connecté</small></div><button className="lb-btn small" onClick={() => onNav('profile')}>Profil</button></div>
              <div className="set-row"><div><b>Déconnexion</b><small>Tes données restent sur ton compte.</small></div><button className="lb-btn small" onClick={() => void logout()}>Se déconnecter</button></div>
            </> : <div className="set-row"><div><b>{status === 'loading' ? 'Connexion…' : 'Non connecté'}</b><small>Un compte garde ton niveau, ton Enkephalin et ton inventaire.</small></div>{supabaseConfigured() && <button className="lb-btn small" onClick={() => onNav('profile')}>Se connecter</button>}</div>}
          </>}
          {cat === 'about' && <>
            <h3>À propos</h3>
            <div className="set-row"><div><b>Version</b><small>build {typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'}</small></div></div>
            <div className="set-row"><div><b>Réglages de cet appareil</b><small>Remet l’audio, l’affichage et la partie à leurs valeurs d’origine. Ne touche ni ton compte ni tes données.</small></div>
              <button className="lb-btn small" onClick={() => { if (confirm('Remettre les réglages de cet appareil par défaut ?')) { resetSettings(); setVol('music', 1); setVol('sfx', 1); setMuted(false); bump(); } }}>Réinitialiser</button></div>
          </>}
        </div>
      </div>
      {pickStage && <StagePicker onClose={() => setPickStage(false)} />}
    </Screen>
  );
}
