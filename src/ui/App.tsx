import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { MainMenu } from './Menu';
import type { View } from './Screens';
import { applyRemoteRadio } from './radio';
import { getSettings } from './settings';
import { Volume } from './Volume';
import { Loader } from './Loader';
import { finishGame, recordGame, useAccount } from '../net/account';
import { setMusic } from './music';
// Écrans chargés à la demande : le premier chargement du site est plus léger.
const ExtractionScreen = lazy(() => import('./Extraction').then((m) => ({ default: m.ExtractionScreen })));
const CharIndex = lazy(() => import('./Index').then((m) => ({ default: m.CharIndex })));
const ProfileScreen = lazy(() => import('./Profile').then((m) => ({ default: m.ProfileScreen })));
const BattleScreen = lazy(() => import('./Battle').then((m) => ({ default: m.BattleScreen })));
const DraftScreen = lazy(() => import('./Draft').then((m) => ({ default: m.DraftScreen })));
const TeamsReveal = lazy(() => import('./Draft').then((m) => ({ default: m.TeamsReveal })));
const EnkephalinScreen = lazy(() => import('./Screens').then((m) => ({ default: m.EnkephalinScreen })));
const InventoryScreen = lazy(() => import('./Screens').then((m) => ({ default: m.InventoryScreen })));
const DispenseScreen = lazy(() => import('./Screens').then((m) => ({ default: m.DispenseScreen })));
const MailScreen = lazy(() => import('./Screens').then((m) => ({ default: m.MailScreen })));
const RadioScreen = lazy(() => import('./Screens').then((m) => ({ default: m.RadioScreen })));
const SettingsScreen = lazy(() => import('./Screens').then((m) => ({ default: m.SettingsScreen })));
import { clearSaved, clientId, startOnline, startTraining, useGame } from './handle';
import type { Handle } from './handle';
import type { ModeId } from '../draft/modes';
import { MODES } from '../draft/modes';
import { SupabaseTransport, newRoomCode, supabaseConfigured } from '../net/supabaseTransport';

const LAST = 'limbus:last';
const readLast = (): { code: string; role: number; mode?: ModeId } | null => {
  try { const v = localStorage.getItem(LAST); return v ? JSON.parse(v) : null; } catch { return null; }
};
const writeLast = (v: { code: string; role: number; mode?: ModeId } | null) => {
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

/** Téléphone : tente de verrouiller le mode paysage (Android) ; sinon, invite à tourner l'appareil (iOS). */
function LandscapeGuard() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const phone = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700;
    const upd = () => setPortrait(phone() && window.innerHeight > window.innerWidth);
    upd();
    addEventListener('resize', upd); addEventListener('orientationchange', upd);
    const lock = async () => {
      if (!phone()) return;
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
        await (screen.orientation as any)?.lock?.('landscape');
      } catch { /* non supporté (iOS) : l'invite de rotation sert de repli */ }
    };
    addEventListener('pointerup', lock, { once: true });
    return () => { removeEventListener('resize', upd); removeEventListener('orientationchange', upd); removeEventListener('pointerup', lock); };
  }, []);
  if (!portrait) return null;
  return <div className="rot-guard"><div className="rot-ico">📱↻</div><b>Tourne ton téléphone</b><span>Le jeu se joue en mode paysage.</span></div>;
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
  const [view, setView] = useState<View>('menu');
  const [exp, setExp] = useState(0);
  const { profile: acct } = useAccount();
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

  // +5 EXP quand une partie se termine (une seule fois par partie).
  const finished = useRef<Handle | null>(null);
  useEffect(() => {
    if (!h || phase !== 'over' || !battle || finished.current === h) return;
    finished.current = h;
    void finishGame().then((n) => { if (n > 0) { setExp(n); setTimeout(() => setExp(0), 4000); } });
  }, [h, phase, battle]);
  // Choix de la Radio enregistrés sur le compte.
  useEffect(() => { if (acct) applyRemoteRadio(acct.radio); }, [acct?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Musique : menu hors partie, « bans » pendant le draft, le combat la gère lui-même.
  const drafting = !!h && !!h.core.draft && h.core.draft.phase !== 'done' && h.core.phase === 'draft';
  const inFight = !!h && !!h.core.battle && !drafting;
  useEffect(() => { if (!h) setMusic('menu'); else if (!inFight) setMusic(drafting ? 'bans' : 'menu'); }, [h, drafting, inFight]);

  const connect = async (c: string, role: number | null, mode?: ModeId) => {
    setBusy(true); setErr(null);
    const r = await SupabaseTransport.connect(c, role, clientId(), mode);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    writeLast({ code: c, role: r.role, mode: r.mode });
    history.replaceState(null, '', `#room=${c}`);
    setReady(false);
    setH(startOnline(c, r.role, r.transport, r.mode));
  };
  const create = (mode: ModeId) => connect(newRoomCode(), 0, mode);
  const join = (c: string) => connect(c.trim().toUpperCase(), null);
  const training = () => { setReady(false); setH(startTraining()); };
  const lab = (t: string[][], mode: ModeId) => { setReady(false); setH(startTraining(t, mode)); };
  const leave = () => {
    if (h) { h.close(); if (h.code) clearSaved(h.code, h.me); }
    writeLast(null); history.replaceState(null, '', location.pathname); setH(null); setErr(null);
  };
  const url = h?.code ? `${location.origin}${location.pathname}#room=${h.code}` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };

  // ---------- Menu et sections ----------
  const back = () => setView('menu');
  if (!h && view === 'profile') return <ProfileScreen onBack={back} />;
  if (!h && view === 'sinners') return <CharIndex onBack={back} />;
  if (!h && view === 'inventory') return <InventoryScreen onBack={back} />;
  if (!h && view === 'mail') return <MailScreen onBack={back} />;
  if (!h && view === 'enkephalin') return <EnkephalinScreen onBack={back} onNav={setView} />;
  if (!h && view === 'extraction') return <ExtractionScreen onBack={back} />;
  if (!h && view === 'dispense') return <DispenseScreen onBack={back} />;
  if (!h && view === 'radio') return <RadioScreen onBack={back} />;
  if (!h && view === 'settings') return <SettingsScreen onBack={back} onNav={setView} />;
  if (!h) {
    return <MainMenu onNav={setView} training={training} lab={lab} create={create} join={join} code={code} setCode={setCode} cfg={supabaseConfigured()} busy={busy} err={err}
      last={last.current} resume={() => connect(last.current!.code, last.current!.role, last.current!.mode ?? '1v1')} newer={newer} />;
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
        <h2>Salon {h.code} — {core.mode.label}</h2>
        <p>Envoie ce lien {core.n > 2 ? 'aux autres joueurs' : 'à ton adversaire'} :</p>
        <div className="share"><code>{url}</code><button className="btn" onClick={copy}>{copied ? 'Copié ✔' : 'Copier'}</button></div>
        <p className="muted">{core.n > 2 ? `Joueurs : ${h.others + 1} / ${core.n} — la partie démarre quand le salon est complet.` : 'En attente de l’adversaire…'}</p>
        {core.n > 2 && <p className="muted small">{MODES[core.mode.id].desc}</p>}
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
      <LandscapeGuard />
      {!(core.battle && !(core.draft && core.draft.phase !== 'done' && core.phase === 'draft') && ready) && <SoundToggle />}
      <button className="leave" onClick={() => { if (core.phase === 'over' || !getSettings().confirmLeave || confirm('Quitter la partie ?')) leave(); }}>⌂ Menu</button>
      {exp > 0 && <div className="exp-toast">+{exp} EXP</div>}
      {body}
    </div>
  );
}

export function App() {
  const [booting, setBooting] = useState(true);
  return <><Suspense fallback={<div className="lazy-fb">Chargement…</div>}><AppInner /></Suspense>{booting && <Loader onEnter={() => setBooting(false)} />}</>;
}
