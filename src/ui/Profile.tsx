import { useCallback, useEffect, useState } from 'react';
import { ALL_CHARACTERS } from '../data';
import { getChar } from '../engine';
import { BLANK, CUSTOM_AVATARS, MAX_FAVORITES, PHRASES, WORDS } from '../data/profile';
import { acceptRequest, loadFriends, loadInventory, useCatalog, login, logout, register, removeFriend, saveProfile, sendRequest, useAccount, pfpUrl } from '../net/account';
import type { Friends, Profile } from '../net/account';
import { supabaseConfigured } from '../net/supabaseTransport';
import { Portrait, asset } from './sprites';
import { levelInfo } from '../data/levels';
import { useEnk } from './Menu';
import { useDecoUrl } from './Extraction';


export function Avatar({ id, size = 64 }: { id: string; size?: number }) {
  const cat = useCatalog();
  const custom = id.startsWith('img:') ? CUSTOM_AVATARS.find((a) => a.id === id.slice(4))
    : id.startsWith('item:') ? (() => { const it = cat.find((x) => x.id === id.slice(5)); return it?.file ? { file: it.file } : null; })() : null;
  const src = custom ? (custom.file.startsWith('u/') ? pfpUrl(custom.file) : asset(`avatars/${custom.file}`)) : '';
  const ch = id.startsWith('char:') ? ALL_CHARACTERS.find((c) => c.id === id.slice(5)) : null;
  return (
    <div className="pf-avatar" style={{ width: size, height: size }}>
      {custom ? <img src={src} alt="" draggable={false} loading="lazy" />
        : ch ? <Portrait def={ch} size="sm" bare className="pf-face" /> : <span>?</span>}
    </div>
  );
}

/** Bannière de profil : la photo de profil se place DANS le trou rond de la bannière (le cadre passe par-dessus). */
export function DecoFrame({ deco, avatar, width }: { deco: string; avatar: string; width: number | string }) {
  return (
    <div className="deco-frame" style={{ width }}>
      <div className="deco-hole"><Avatar id={avatar} size={64} /></div>
      <img className="deco-over" src={deco} alt="" draggable={false} />
    </div>
  );
}

export const mostPlayed = (counts: Record<string, number>): { id: string; n: number } | null => {
  const e = Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return e.length ? { id: e[0][0], n: e[0][1] } : null;
};

export function PhraseText({ p }: { p: Pick<Profile, 'phrase_id' | 'phrase_word'> }) {
  const ph = PHRASES.find((x) => x.id === p.phrase_id);
  if (!ph) return <span className="muted">Aucune phrase.</span>;
  const parts = ph.text.split(BLANK);
  return <span className="pf-phrase">« {parts.map((t, i) => <span key={i}>{t}{i < parts.length - 1 && <b>{p.phrase_word || '…'}</b>}</span>)} »</span>;
}

/** Liste filtrable (recherche) pour choisir une phrase ou un mot. */
function Picker({ items, value, onPick, label, render }: { items: { key: string; text: string }[]; value: string | null; onPick: (k: string) => void; label: string; render?: (t: string) => string }) {
  const [q, setQ] = useState('');
  const f = q.trim().toLowerCase();
  const shown = f ? items.filter((i) => i.text.toLowerCase().includes(f)) : items;
  return (
    <div className="pf-pick">
      <input placeholder={`Rechercher ${label}…`} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="pf-list">
        {shown.length === 0 && <span className="muted small">Aucun résultat.</span>}
        {shown.map((i) => <button key={i.key} className={value === i.key ? 'on' : ''} onClick={() => onPick(i.key)}>{render ? render(i.text) : i.text}</button>)}
      </div>
    </div>
  );
}

function CharChip({ id, n }: { id: string; n?: number }) {
  const c = ALL_CHARACTERS.find((x) => x.id === id);
  if (!c) return null;
  return <span className="pf-chip" style={{ ['--c' as string]: c.color }} title={c.name}><Avatar id={`char:${id}`} size={34} />{c.name}{n !== undefined && <em>×{n}</em>}</span>;
}

function AuthForm() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [u, setU] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    setErr(mode === 'login' ? await login(u, pw) : await register(u.trim(), pw));
    setBusy(false);
  };
  return (
    <form className="pf-card pf-auth" onSubmit={go}>
      <div className="pf-tabs">
        <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr(null); }}>Connexion</button>
        <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setErr(null); }}>Créer un compte</button>
      </div>
      <input placeholder="Pseudo" value={u} maxLength={16} autoComplete="username" onChange={(e) => setU(e.target.value)} />
      <input placeholder="Mot de passe" type="password" value={pw} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onChange={(e) => setPw(e.target.value)} />
      {mode === 'register' && <p className="muted small">Pseudo de 3 à 16 caractères (lettres, chiffres, _ ou -), unique. Aucun e-mail demandé : garde bien ton mot de passe, il ne peut pas être récupéré.</p>}
      {err && <div className="error">{err}</div>}
      <button className="btn big" disabled={busy || u.length < 3 || pw.length < 6}>{mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</button>
    </form>
  );
}

function Editor({ p }: { p: Profile }) {
  const [msg, setMsg] = useState('');
  const cat = useCatalog();
  const [owned, setOwned] = useState<string[]>([]);
  useEffect(() => { void loadInventory().then(setOwned).catch(() => undefined); }, [p.id]);
  const flash = (m: string | null) => { setMsg(m ?? 'Enregistré ✔'); setTimeout(() => setMsg(''), 1800); };
  const toggleFav = (id: string) => {
    const has = p.favorites.includes(id);
    if (!has && p.favorites.length >= MAX_FAVORITES) { flash(`${MAX_FAVORITES} favoris maximum.`); return; }
    void saveProfile({ favorites: has ? p.favorites.filter((x) => x !== id) : [...p.favorites, id] }).then(flash);
  };
  return (
    <div className="pf-card">
      <h3>Personnaliser {msg && <small className="pf-msg">{msg}</small>}</h3>
      <h4>Image de profil</h4>
      <div className="pf-grid">
        {ALL_CHARACTERS.map((c) => <button key={c.id} className={p.avatar === `char:${c.id}` ? 'on' : ''} onClick={() => void saveProfile({ avatar: `char:${c.id}` }).then(flash)} title={c.name}><Avatar id={`char:${c.id}`} size={52} /></button>)}
        {p.avatar.startsWith('img:') && <button className="on" title="Portrait actuel"><Avatar id={p.avatar} size={52} /></button>}
        {cat.filter((i) => i.kind === 'pfp' && owned.includes(i.id)).map((i) => <button key={i.id} className={p.avatar === `item:${i.id}` ? 'on' : ''} onClick={() => void saveProfile({ avatar: `item:${i.id}` }).then(flash)} title={i.name}><Avatar id={`item:${i.id}`} size={52} /></button>)}
      </div>
      <p className="muted small">Plus d’images de profil dans l’onglet Extraction du menu.</p>
      <h4>Phrase de profil</h4>
      <Picker label="une phrase" items={PHRASES.map((x) => ({ key: x.id, text: x.text }))} value={p.phrase_id} onPick={(k) => void saveProfile({ phrase_id: k }).then(flash)} render={(t) => t.split(BLANK).join('___')} />
      <h4>Mot qui remplace le trou</h4>
      <Picker label="un mot" items={WORDS.map((w) => ({ key: w, text: w }))} value={p.phrase_word} onPick={(k) => void saveProfile({ phrase_word: k }).then(flash)} />
      <div className="pf-preview"><span className="muted small">Aperçu :</span> <PhraseText p={p} /></div>
      <h4>Personnages favoris ({p.favorites.length}/{MAX_FAVORITES})</h4>
      <div className="pf-grid">
        {ALL_CHARACTERS.map((c) => <button key={c.id} className={p.favorites.includes(c.id) ? 'on' : ''} onClick={() => toggleFav(c.id)} title={c.name}><Avatar id={`char:${c.id}`} size={52} /></button>)}
      </div>
    </div>
  );
}

function FriendRow({ f, children }: { f: Profile; children?: React.ReactNode }) {
  const top = mostPlayed(f.pick_counts);
  return (
    <div className="pf-friend">
      <Avatar id={f.avatar} size={46} />
      <div className="pf-fi"><b>{f.username}</b><div className="small"><PhraseText p={f} /></div>
        <div className="pf-mini">
          {f.favorites.length > 0 && <span>★ {f.favorites.map((id) => getChar(id).name).join(', ')}</span>}
          {top && <span>🏆 {getChar(top.id).name} ×{top.n}</span>}
          <span>{f.games_played} parties</span>
        </div>
      </div>
      <div className="pf-fa">{children}</div>
    </div>
  );
}

function FriendsPanel() {
  const [fr, setFr] = useState<Friends | null>(null);
  const [name, setName] = useState(''); const [msg, setMsg] = useState('');
  const refresh = useCallback(() => { void loadFriends().then(setFr).catch(() => setFr({ friends: [], incoming: [], outgoing: [] })); }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const add = async (e: React.FormEvent) => { e.preventDefault(); if (!name.trim()) return; setMsg(await sendRequest(name)); setName(''); refresh(); };
  return (
    <div className="pf-card">
      <h3>Amis</h3>
      <form className="pf-word" onSubmit={add}>
        <input placeholder="Pseudo de l'ami à ajouter" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()}>Ajouter</button>
      </form>
      {msg && <div className="muted small">{msg}</div>}
      {!fr && <div className="muted">Chargement…</div>}
      {fr && fr.incoming.length > 0 && <><h4>Demandes reçues</h4>{fr.incoming.map((f) => <FriendRow key={f.id} f={f}><button className="btn" onClick={() => void acceptRequest(f.id).then(refresh)}>Accepter</button><button className="btn ghost" onClick={() => void removeFriend(f.id).then(refresh)}>Refuser</button></FriendRow>)}</>}
      {fr && <><h4>Mes amis ({fr.friends.length})</h4>
        {fr.friends.length === 0 && <div className="muted small">Pas encore d’amis : ajoute quelqu’un par son pseudo.</div>}
        {fr.friends.map((f) => <FriendRow key={f.id} f={f}><button className="btn ghost" onClick={() => { if (confirm(`Retirer ${f.username} de tes amis ?`)) void removeFriend(f.id).then(refresh); }}>Retirer</button></FriendRow>)}</>}
      {fr && fr.outgoing.length > 0 && <><h4>Demandes envoyées</h4>{fr.outgoing.map((f) => <FriendRow key={f.id} f={f}><button className="btn ghost" onClick={() => void removeFriend(f.id).then(refresh)}>Annuler</button></FriendRow>)}</>}
      <button className="btn ghost" onClick={refresh}>↻ Actualiser</button>
    </div>
  );
}

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { status, profile: p } = useAccount();
  const top = p ? mostPlayed(p.pick_counts) : null;
  const rows = p ? Object.entries(p.pick_counts).filter(([id, n]) => n > 0 && ALL_CHARACTERS.some((c) => c.id === id)).sort((a, b) => b[1] - a[1]) : [];
  const max = rows[0]?.[1] ?? 1;
  const enk = useEnk();
  const L = p ? levelInfo(p.exp) : null;
  const deco = useDecoUrl(p?.deco);
  return (
    <div className="lb"><div className="pf">
      <div className="pf-top"><button className="btn" onClick={onBack}>← Retour</button><h2>Profil</h2>{p && <button className="btn ghost" onClick={() => void logout()}>Se déconnecter</button>}</div>
      {!supabaseConfigured() && <div className="notice">Le compte nécessite Supabase, qui n’est pas configuré ici.</div>}
      {supabaseConfigured() && status === 'loading' && <div className="center-msg">Connexion…</div>}
      {supabaseConfigured() && status === 'out' && <AuthForm />}
      {p && (
        <div className="pf-cols">
          <div className="pf-left">
            <div className={`pf-card pf-head ${deco ? 'has-deco' : ''}`}>
              {deco ? <DecoFrame deco={deco} avatar={p.avatar} width="min(100%, 440px)" /> : <Avatar id={p.avatar} size={96} />}
              <div><h1>{p.username}</h1><PhraseText p={p} /><div className="muted small">Membre depuis le {new Date(p.created_at).toLocaleDateString('fr-FR')}</div></div>
            </div>
            {L && <div className="pf-card pf-lv">
              <div className="pf-lvn"><small>NIVEAU</small><b>{L.level}</b></div>
              <div className="pf-lvb"><div className="plate-bar"><i style={{ width: `${Math.round(L.ratio * 100)}%` }} /><span>{L.into} / {L.need} EXP</span></div><small className="muted">Une partie terminée = 5 EXP · EXP total : {p.exp}</small></div>
              <div className="plate-enk" title="+1 toutes les 5 minutes, même hors ligne"><span>✦</span><b>{enk}</b></div>
            </div>}
            <div className="pf-card">
              <h3>Statistiques</h3>
              <div className="pf-stats">
                <div><b>{p.games_played}</b><span>parties jouées</span></div>
                <div><b>{p.online_games}</b><span>en ligne</span></div>
              </div>
              <div className="pf-two">
                <div><h4>Personnage le plus joué</h4>{top ? <CharChip id={top.id} n={top.n} /> : <span className="muted small">Pas encore de partie.</span>}</div>
                <div><h4>Favoris</h4>{p.favorites.length ? <div className="pf-chips">{p.favorites.map((id) => <CharChip key={id} id={id} />)}</div> : <span className="muted small">Aucun favori.</span>}</div>
              </div>
              <h4>Picks par personnage</h4>
              {rows.length === 0 && <span className="muted small">Les picks s’afficheront après ta première partie.</span>}
              {rows.map(([id, n]) => (
                <div key={id} className="pf-bar"><span>{getChar(id).name}</span><i style={{ width: `${(n / max) * 100}%`, background: getChar(id).color }} /><em>{n}</em></div>
              ))}
            </div>
            <Editor p={p} />
          </div>
          <div className="pf-right"><FriendsPanel /></div>
        </div>
      )}
    </div></div>
  );
}

export function AccountChip({ onClick }: { onClick: () => void }) {
  const { status, profile: p } = useAccount();
  if (!supabaseConfigured()) return null;
  return (
    <button className="acct-chip" onClick={onClick}>
      {p ? <><Avatar id={p.avatar} size={30} />{p.username}</> : <>👤 {status === 'loading' ? '…' : 'Se connecter'}</>}
    </button>
  );
}
