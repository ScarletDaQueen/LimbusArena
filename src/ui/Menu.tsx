import { useEffect, useMemo, useState } from 'react';
import { useDecoUrl } from './Extraction';
import { ALL_CHARACTERS, WIP_CHARACTERS } from '../data';
import { ENK_INTERVAL_MS, enkInfo, levelInfo } from '../data/levels';
import type { EnkInfo } from '../data/levels';
import { loadMails, syncEnk, useAccount } from '../net/account';
import { Avatar, DecoFrame } from './Profile';
import { asset, spriteUrl } from './sprites';
import type { View } from './Screens';
import { MODES, MODE_LIST } from '../draft/modes';
import type { ModeId } from '../draft/modes';

/** Enkephalin affiché : solde du serveur + temps écoulé (+1 / 5 min, plafonné au maximum, même hors ligne). Se met à jour chaque seconde. */
export function useEnkInfo(): EnkInfo | null {
  const { profile: p } = useAccount();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  return p ? enkInfo(p, now) : null;
}
export const useEnk = (): number => useEnkInfo()?.enk ?? 0;
export const fmtClock = (ms: number): string => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function useMailBadge(): number {
  const { profile: p } = useAccount();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!p) { setN(0); return; }
    let off = false;
    const run = () => { void loadMails().then((m) => { if (!off) setN(m.filter((x) => !x.read || ((x.enk > 0 || x.item_id) && !x.claimed)).length); }).catch(() => undefined); };
    run(); const t = window.setInterval(run, 120000);
    return () => { off = true; window.clearInterval(t); };
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return n;
}

// ---------- Annonces ----------
/**
 * SPRITES D'ANNONCE TEMPORAIRES : deux personnages au hasard se « clashent », et le fond change à chaque annonce.
 * Quand les vrais sprites seront prêts, remplacer `makeSlides()` par une liste { left, right, bg, text } pointant vers leurs fichiers.
 */
interface Slide { left: string | null; right: string | null; bg: string; text: string; a: string; b: string }
function makeSlides(): Slide[] {
  const withSprite = ALL_CHARACTERS.filter((c) => spriteUrl(c.id, 'attack', null));
  const pairs: Slide[] = [];
  for (let i = 0; i < withSprite.length; i++) {
    const A = withSprite[i], B = withSprite[(i * 5 + 3) % withSprite.length];
    if (A.id === B.id) continue;
    pairs.push({
      left: spriteUrl(A.id, 'attack', null), right: spriteUrl(B.id, 'attack', null), a: A.name, b: B.name,
      bg: `radial-gradient(ellipse at 50% 70%, ${A.color}66, transparent 55%), radial-gradient(ellipse at 20% 30%, ${B.color}55, transparent 50%), linear-gradient(120deg, #15110d, #0b0a0c 60%, #1a0f0f)`,
      text: `${A.name} VS ${B.name}`,
    });
  }
  return pairs;
}
function Announce() {
  const slides = useMemo(() => { const s = makeSlides(); for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s; }, []);
  const [i, setI] = useState(0);
  useEffect(() => { if (slides.length < 2) return; const t = window.setTimeout(() => setI((n) => (n + 1) % slides.length), 6500); return () => window.clearTimeout(t); }, [i, slides.length]);
  const s = slides[i];
  return (
    <div className="ann" onClick={() => setI((n) => (n + 1) % Math.max(1, slides.length))} title="Annonce suivante">
      {s && <div className="ann-slide" key={i} style={{ background: s.bg }}>
        <div className="ann-grid" />
        {s.left && <img className={`ann-sp l ${s.left.includes('jeannedarc/') ? 'inv' : ''}`} src={s.left} alt="" draggable={false} />}
        {s.right && <img className={`ann-sp r ${s.right.includes('jeannedarc/') ? 'inv' : ''}`} src={s.right} alt="" draggable={false} />}
        <div className="ann-clash" />
        <div className="ann-text">{s.text}<small>annonce temporaire</small></div>
      </div>}
      <div className="ann-logo"><small>MULTIVERSAL</small><span>CLASHING</span><small>ARENA</small></div>
      <div className="ann-dots">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
    </div>
  );
}

// ---------- Plaque joueur ----------
function Plate({ onNav }: { onNav: (v: View) => void }) {
  const { profile: p, status } = useAccount();
  const E = useEnkInfo();
  const deco = useDecoUrl(p?.deco);
  if (!p || !E) return <button className="plate out" onClick={() => onNav('profile')}>{status === 'loading' ? 'Connexion…' : 'Non connecté — touche pour te connecter'}</button>;
  const L = levelInfo(p.exp);
  return (
    <div className="plate">
      <button className={`plate-id ${deco ? 'has-deco' : ''}`} onClick={() => onNav('profile')} title="Ouvrir le profil">
        {deco ? <DecoFrame deco={deco} avatar={p.avatar} width={168} /> : <Avatar id={p.avatar} size={50} />}
        <div className="plate-lv"><small>LV</small><b>{String(L.level).padStart(3, '0')}</b></div>
        <div className="plate-mid">
          <b className="plate-name">{p.username}</b>
          <div className="plate-bar"><i style={{ width: `${Math.round(L.ratio * 100)}%` }} /><span>{L.into} / {L.need} EXP</span></div>
        </div>
      </button>
      <button className="plate-res" onClick={() => onNav('enkephalin')} title="Enkephalin : +1 toutes les 5 minutes, même hors ligne. Touche pour ouvrir.">
        <div className="res-row"><span className="res-pill"><img src={asset('ui/enk.png')} alt="Enkephalin" /><b>{E.enk}</b></span><span className="res-pill"><img src={asset('ui/module.png')} alt="Modules" /><b>{E.modules}</b></span></div>
        <div className="enk-gauge"><i style={{ width: `${Math.min(100, (E.enk / E.max) * 100)}%` }} /><span>{E.enk} / {E.max}</span></div>
      </button>
    </div>
  );
}

/** Labo de test (réservé au compte ScarletDaQueen, hors ligne contre l'IA) : choisir librement les persos de chaque joueur, dans tous les modes. */
const LAB_DEFAULT = ['sonic', 'rodion', 'yisang', 'honglu', 'outis', 'ryoshu', 'megumin', 'subaru'];
function TestLab({ start }: { start: (t: string[][], mode: ModeId) => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ModeId>('1v1');
  const [sel, setSel] = useState<string[]>(LAB_DEFAULT);
  const m = MODES[mode];
  const cpp = mode === '2v2' ? 1 : 2;
  const set = (i: number, v: string) => setSel((x) => x.map((y, k) => (k === i ? v : y)));
  const pick = (i: number, label: string) => (
    <label key={i} className="lab-sel">{label}<select value={sel[i]} onChange={(e) => set(i, e.target.value)}>{[...ALL_CHARACTERS, ...WIP_CHARACTERS].map((c) => <option key={c.id} value={c.id}>{c.name}{WIP_CHARACTERS.includes(c) ? ' (sans sprites)' : ''}</option>)}</select></label>
  );
  if (!open) return <button className="lbm-card" onClick={() => setOpen(true)}><small>RÉSERVÉ — TEST</small><b>Labo de test</b><span>n’importe quel perso, tous les modes</span></button>;
  const slots = Array.from({ length: m.players * cpp }, (_, i) => i);
  return (
    <div className="lbm-card lab">
      <small>LABO DE TEST · HORS LIGNE</small>
      <label className="lab-sel">Mode<select value={mode} onChange={(e) => setMode(e.target.value as ModeId)}>{MODE_LIST.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      <div className="lab-grid">{slots.map((i) => pick(i, `${Math.floor(i / cpp) === 0 ? 'Moi' : 'IA ' + Math.floor(i / cpp)} ${cpp > 1 ? (i % cpp) + 1 : ''}`))}</div>
      <div className="join-row"><button className="lb-btn" onClick={() => start(Array.from({ length: m.players }, (_, p) => slots.slice(p * cpp, p * cpp + cpp).map((i) => sel[i])), mode)}>Lancer le combat</button><button className="lb-btn" onClick={() => setOpen(false)}>Fermer</button></div>
    </div>
  );
}

export interface MenuProps {
  onNav: (v: View) => void; training: () => void; lab: (t: string[][], mode: ModeId) => void; create: (mode: ModeId) => void; join: (c: string) => void;
  code: string; setCode: (c: string) => void; cfg: boolean; busy: boolean; err: string | null;
  last: { code: string; role: number; mode?: ModeId } | null; resume: () => void; newer: string | null;
}
export function MainMenu(P: MenuProps) {
  const { profile: p } = useAccount();
  const [pick, setPick] = useState(false);
  const mails = useMailBadge();
  useEffect(() => { if (p) void syncEnk(); }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lb lbm">
      {P.newer && <div className="update-banner">Nouvelle version disponible — <a href={`${location.pathname}?v=${P.newer}`}>recharger</a></div>}
      <div className="lbm-frame">
        <div className="lbm-top">
          <Announce />
          <div className="lbm-side">
            <div className="lbm-icons">
              <button className="ico" title="Courrier" onClick={() => P.onNav('mail')}>✉{mails > 0 && <em>{mails}</em>}</button>
              <button className="ico" title="Radio" onClick={() => P.onNav('radio')}>♫</button>
              <button className="ico" title="Paramètres" onClick={() => P.onNav('settings')}>⚙</button>
            </div>
            {p?.username === 'ScarletDaQueen' && <TestLab start={P.lab} />}
            <button className="lbm-card hero" onClick={P.training}><small>HORS LIGNE</small><b>Entraînement</b><span>contre l’IA</span></button>
            <button className="lbm-card" disabled={!P.cfg || P.busy} onClick={() => setPick(true)}><small>EN LIGNE</small><b>Créer un salon</b></button>
            <div className="lbm-card join">
              <small>EN LIGNE</small>
              <div className="join-row">
                <input placeholder="CODE DU SALON" value={P.code} maxLength={8} onChange={(e) => P.setCode(e.target.value.toUpperCase())} />
                <button className="lb-btn" disabled={!P.cfg || P.busy || P.code.length < 4} onClick={() => P.join(P.code)}>Rejoindre</button>
              </div>
              {P.last && P.cfg && <button className="lb-btn small" disabled={P.busy} onClick={P.resume}>↻ Reprendre la partie {P.last.code}</button>}
            </div>
            {!P.cfg && <div className="notice">Multijoueur désactivé : Supabase n’est pas configuré. L’entraînement fonctionne.</div>}
            {P.busy && <div className="muted small">Connexion…</div>}
            {P.err && <div className="error">{P.err}</div>}
          </div>
        </div>
        <div className="lbm-bottom">
          <Plate onNav={P.onNav} />
          <nav className="lbm-tabs">
            <button onClick={() => P.onNav('extraction')}>Extraction</button>
            <button onClick={() => P.onNav('dispense')}>Dispense</button>
            <button onClick={() => P.onNav('sinners')}>Sinners</button>
            <button onClick={() => P.onNav('inventory')}>Inventaire</button>
            <button onClick={() => P.onNav('profile')}>Profil</button>
          </nav>
        </div>
      </div>
      {pick && (
        <div className="modal-back" onClick={() => setPick(false)}>
          <div className="modal mode-pick" onClick={(e) => e.stopPropagation()}>
            <h2>Mode de jeu</h2>
            <div className="mode-list">
              {MODE_LIST.map((m) => (
                <button key={m.id} className="mode-btn" onClick={() => { setPick(false); P.create(m.id); }}>
                  <b>{m.label}</b><span>{m.desc}</span><small>{m.players} joueurs</small>
                </button>
              ))}
            </div>
            <button className="lb-btn" onClick={() => setPick(false)}>Annuler</button>
          </div>
        </div>
      )}
      <p className="lbm-foot">build {typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'} · 12 personnages · draft + bans · combat 2v2 à coins, clashes et Sanity</p>
    </div>
  );
}
export { ENK_INTERVAL_MS };
