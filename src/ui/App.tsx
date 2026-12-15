import { useEffect, useRef, useState } from 'react';
import { CharIndex } from './Index';
import { Volume } from './Volume';
import { Loader } from './Loader';
import { AccountChip, ProfileScreen } from './Profile';
import { recordGame } from '../net/account';
import './music';
import { BattleScreen } from './Battle';
import { DraftScreen, TeamsReveal } from './Draft';
import { clearSaved, clientId, startOnline, startTraining, useGame } from './handle';
import type { Handle } from './handle';
import { SupabaseTransport, newRoomCode, supabaseConfigured } from '../net/supabaseTransport';

const LAST = 'limbus:last';
const readLast = (): { code: string; role: 0 | 1 } | null => {
  try { const v = localStorage.getItem(LAST); return v ? JSON.parse(v) : null; } catch { return null; }
};
const writeLast = (v: { code: string; role: 0 | 1 } | null) => {
  try { v ? localStorage.setItem(LAST, JSON.stringify(v)) : localStorage.removeItem(LAST); } catch { /* ignore */ }
};
const hashCode = (): string => (location.hash.match(/room=([A-Za-z0-9]{4,8})/)?.[1] ?? '').toUpperCase();

/** Si le site déployé est plus récent que la page chargée (cache navigateur / CDN), recharge en contournant le cache. */
function useVersionCheck(): string | null {
  const [newer, setNewer] = useState<string | null>(null);
  useEffect(() => {
    if (typeof __BUILD__ !== 'string') return;
    let off = false;
    fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { build?: string } | null) => {
        if (off || !j?.build || j.build === __BUILD__) return;
        let tried = false;
        try { tried = sessionStorage.getItem('mca-reload') === j.build; sessionStorage.setItem('mca-reload', j.build); } catch { /* ignore */ }
        if (!tried) location.replace(`${location.pathname}?v=${encodeURIComponent(j.build)}${location.hash}`);
        else setNewer(j.build);
      })
      .catch(() => {});
    return () => { off = true; };
  }, []);
  return newer;
}

const SoundToggle = () => <Volume className="snd-toggle" />;

function AppInner() {
  const newer = useVersionCheck();
  const [h, setH] = useState<Handle | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [code, setCode] = useState(hashCode());
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<'menu' | 'index' | 'profile'>('menu');
  const last = useRef(readLast());
  useGame(h);
  const phase = h?.core.phase;
  useEffect(() => { if (phase === 'over') writeLast(null); }, [phase]);
  // Statistiques de compte : une partie + les personnages joués, enregistrés une seule fois par partie dès que le combat est lancé.
  const recorded = useRef<Handle | null>(null);
  const battle = h?.core.battle;
  useEffect(() => {
    if (!h || !battle || recorded.current === h) return;
    recorded.current = h;
    void recordGame(battle.units.filter((u) => u.owner === h.me).map((u) => u.charId), h.mode === 'online');
  }, [h, battle]);

  const connect = async (c: string, role: 0 | 1) => {
    setBusy(true); setErr(null);
    const r = await SupabaseTransport.connect(c, role, clientId());
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    writeLast({ code: c, role });
    history.replaceState(null, '', `#room=${c}`);
    setReady(false);
    setH(startOnline(c, role, r.transport));
  };
  const create = () => connect(newRoomCode(), 0);
  const join = (c: string) => connect(c.trim().toUpperCase(), 1);
  const training = () => { setReady(false); setH(startTraining()); };
  const leave = () => {
    if (h) { h.close(); if (h.code) clearSaved(h.code, h.me); }
    writeLast(null); history.replaceState(null, '', location.pathname); setH(null); setErr(null);
  };
  const url = h?.code ? `${location.origin}${location.pathname}#room=${h.code}` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };

  // ---------- Menu ----------
  if (!h && view === 'profile') return <><ProfileScreen onBack={() => setView('menu')} /><SoundToggle /></>;
  if (!h && view === 'index') return <><CharIndex onBack={() => setView('menu')} /><SoundToggle /></>;
  if (!h) {
    const cfg = supabaseConfigured();
    return (
      <div className="menu">
        <SoundToggle />
        <AccountChip onClick={() => setView('profile')} />
        {newer && <div className="update-banner">Nouvelle version disponible — <a href={`${location.pathname}?v=${newer}`}>recharger</a></div>}
        <div className="logo"><small>MULTIVERSAL</small><span>CLASHING</span><small>ARENA</small></div>
        <div className="muted small" style={{ textAlign: 'center' }}>build {typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'}</div>
        <div className="menu-box">
          <button className="btn big" onClick={training}>⚙ Entraînement hors ligne (vs IA)</button>
          <button className="btn big" onClick={() => setView('index')}>📖 Index des personnages</button>
          <div className="sep">MULTIJOUEUR EN LIGNE</div>
          {!cfg && <div className="notice">Supabase n’est pas configuré : le multijoueur en ligne est désactivé. Voir <code>docs/SUPABASE.md</code>. Le mode entraînement fonctionne sans configuration.</div>}
          <button className="btn big" disabled={!cfg || busy} onClick={create}>＋ Créer un salon</button>
          <div className="join-row">
            <input placeholder="CODE DU SALON" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn" disabled={!cfg || busy || code.length < 4} onClick={() => join(code)}>Rejoindre</button>
          </div>
          {last.current && cfg && <button className="btn ghost" disabled={busy} onClick={() => connect(last.current!.code, last.current!.role)}>↻ Reprendre la partie {last.current.code}</button>}
          {busy && <div className="muted">Connexion…</div>}
          {err && <div className="error">{err}</div>}
        </div>
        <p className="muted small foot">12 personnages · draft 3 picks alternés + bans · combat 2v2 à coins, clashes et Sanity · aucun état de jeu n’est envoyé au serveur</p>
      </div>
    );
  }

  const { core } = h;
  const top = (
    <>
      {core.fault && <div className="fault">⚠ Partie interrompue : {core.fault}<button className="btn" onClick={leave}>Quitter</button></div>}
      {h.mode === 'online' && h.transport?.status === 'offline' && <div className="fault">Connexion perdue — reconnexion automatique… (l’état est conservé, tu peux recharger la page)</div>}
    </>
  );
  let body;
  if (core.phase === 'seed' && h.mode === 'online' && !h.peerPresent) {
    body = (
      <div className="center-msg waiting-room">
        <h2>Salon {h.code}</h2>
        <p>Envoie ce lien à ton adversaire :</p>
        <div className="share"><code>{url}</code><button className="btn" onClick={copy}>{copied ? 'Copié ✔' : 'Copier'}</button></div>
        <p className="muted">En attente de l’adversaire…</p>
      </div>
    );
  } else if (core.phase === 'seed' || (core.phase === 'draft' && !core.draft)) {
    body = <div className="center-msg">Négociation de la graine aléatoire commune (commit-reveal)…</div>;
  } else if (core.draft && core.draft.phase !== 'done' && core.phase === 'draft') {
    body = <DraftScreen h={h} />;
  } else if (!ready && core.battle && core.battle.turn <= 1 && core.phase !== 'over') {
    body = <TeamsReveal h={h} onStart={() => setReady(true)} />;
  } else if (core.battle) {
    body = <BattleScreen h={h} />;
  } else body = <div className="center-msg">…</div>;

  return (
    <div className="app">
      {newer && <div className="update-banner">Nouvelle version disponible — <a href={`${location.pathname}?v=${newer}`}>recharger</a></div>}
      {top}
      {!(core.battle && !(core.draft && core.draft.phase !== 'done' && core.phase === 'draft') && ready) && <SoundToggle />}
      <button className="leave" onClick={() => { if (core.phase === 'over' || confirm('Quitter la partie ?')) leave(); }}>⌂ Menu</button>
      {body}
    </div>
  );
}

export function App() {
  const [booting, setBooting] = useState(true);
  return <><AppInner />{booting && <Loader onEnter={() => setBooting(false)} />}</>;
}
