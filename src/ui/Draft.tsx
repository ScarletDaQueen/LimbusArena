import { useEffect, useRef, useState } from 'react';
import { Portrait } from './sprites';
import { getChar } from '../engine';
import { draftActor, pickOrder } from '../draft/draft';
import { MODES } from '../draft/modes';
import { CharModal } from './CharModal';
import { playSfx } from './sfx';
import type { Handle } from './handle';
import { RoleChips } from './RoleChips';

export function CharCard({ id, onClick, state, delay = 0, onInfo }: { id: string; onClick?: () => void; state?: 'banned' | 'mine' | 'enemy' | 'picked'; delay?: number; onInfo?: () => void }) {
  const d = getChar(id);
  return (
    <div className={`char-card ${state ?? ''} ${onClick ? 'clickable' : ''}`} style={{ ['--accent' as string]: d.color, animationDelay: `${delay}ms` }} onClick={onClick}>
      <div className="cc-art"><Portrait def={d} size="xl" bare /></div>
      <div className="cc-body">
        <b className="cc-name">{d.name}</b>
        <span className="cc-title">{d.official ? d.title.replace('The House of Spiders: ', '') : d.title}</span>
        <span className="cc-fr">{d.franchise}</span>
        <RoleChips id={d.id} />
        <div className="cc-stats"><span><i>PV</i>{d.hp}</span><span><i>SPD</i>{d.speed[0]}–{d.speed[1]}</span><span><i>DÉF</i>{d.defense}</span></div>
        <div className="cc-skills">{d.skills.filter((s) => s.slot !== 'hidden').slice(0, 4).map((s) => <em key={s.id}>{s.name.split(' — ')[0]}</em>)}</div>
      </div>
      {onInfo && <button className="info" onClick={(e) => { e.stopPropagation(); onInfo(); }}>ⓘ</button>}
      {onClick && state !== 'banned' && <div className="cc-hint">{state === 'enemy' ? 'BANNIR' : 'CHOISIR'}</div>}
      {state === 'banned' && <div className="ban-x"><span>BANNI</span></div>}
    </div>
  );
}

function Dice({ rolls: rollsIn, tie, final }: { rolls: number[]; tie: boolean; final: boolean }) {
  const rolls = rollsIn as [number, number];
  const [shown, setShown] = useState<[number, number] | null>(null);
  const [rolling, setRolling] = useState(true);
  useEffect(() => {
    setRolling(true);
    playSfx('dice');
    const iv = setInterval(() => setShown([1 + Math.floor(Math.random() * 20), 1 + Math.floor(Math.random() * 20)]), 70);
    const t = setTimeout(() => { clearInterval(iv); setShown(rolls); setRolling(false); }, 1400);
    return () => { clearInterval(iv); clearTimeout(t); };
  }, [rolls[0], rolls[1]]);
  const v = shown ?? rolls;
  return (
    <div className={`dice-pair ${rolling ? 'rolling' : ''}`}>
      {[0, 1].map((p) => (
        <div key={p} className={`d20 ${!rolling && final && v[p] > v[1 - p] ? 'winner' : ''}`}><span>{v[p]}</span><small>Joueur {p + 1}</small></div>
      ))}
      {!rolling && tie && <div className="tie">Égalité — relance !</div>}
    </div>
  );
}

export function DraftScreen({ h }: { h: Handle }) {
  const { core, me } = h;
  const d = core.draft;
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [diceDone, setDiceDone] = useState(false);
  const lastBans = useRef(0);
  useEffect(() => { if (d && d.phase === 'ban' && d.dice.length === 0) { setDiceDone(true); return; }
    if (d && d.phase === 'ban') { setDiceDone(false); const t = setTimeout(() => setDiceDone(true), 2200 + (d.dice.length - 1) * 1700); return () => clearTimeout(t); } }, [d?.phase, d?.dice.length]);
  if (!d) return <div className="center-msg">Négociation de la graine aléatoire commune…</div>;
  const actor = draftActor(d);
  const myTurn = actor === me;
  const mode = MODES[d.mode];
  const target = mode.banTarget(me);
  const others = mode.teamOf.map((_, i) => i).filter((i) => i !== me);
  const act = (fn: () => string | null) => { const e = fn(); setErr(e); h.session.flush(); };
  lastBans.current = d.bans.length;
  const bannedSet = new Set(d.bans.map((b) => b.target));
  const lastDice = d.dice[d.dice.length - 1];

  const slots = (p: number) => (
    <div key={p} className={`team-col ${p === me ? 'mine' : mode.teamOf[p] === mode.teamOf[me] ? 'ally' : 'enemy'}`}>
      <h3>{p === me ? 'Ton équipe' : mode.players === 2 ? 'Équipe adverse' : mode.teamOf[p] === mode.teamOf[me] ? 'Allié' : 'Adversaire'} <span className="muted small">(Joueur {p + 1})</span></h3>
      {Array.from({ length: mode.picks }, (_, i) => i).map((i) => {
        const id = d.picks[p][i];
        if (!id) return <div key={i} className="slot empty">?</div>;
        // Pick de l'adversaire PRIVÉ : caché tant que la phase de sélection n'est pas terminée.
        if (p !== me && d.phase === 'pick') return <div key={i} className="slot hidden"><span>🔒</span><small>Choix de l'adversaire (secret jusqu'aux bans)</small></div>;
        const banned = bannedSet.has(id);
        const canBan = d.phase === 'ban' && diceDone && myTurn && p === target && !banned;
        return <CharCard key={id} id={id} state={banned ? 'banned' : p === me || mode.teamOf[p] === mode.teamOf[me] ? 'mine' : 'enemy'} onClick={canBan ? () => act(() => core.ban(id)) : undefined} onInfo={() => setInfo(id)} />;
      })}
    </div>
  );

  return (
    <div className="draft">
      <div className="draft-top">
        <div className="phase-steps">
          {(['pick', 'ban', 'done'] as const).map((ph, i) => <span key={ph} className={d.phase === ph || (ph === 'done' && d.phase !== 'pick' && d.phase !== 'ban') ? 'on' : ''}><b>{i + 1}</b>{ph === 'pick' ? 'Sélection' : ph === 'ban' ? 'Bannissement' : 'Équipes'}</span>)}
        </div>
        <h2 className="phase-title">{d.phase === 'pick' ? `Sélection — manche ${Math.min(mode.picks, Math.floor(d.step / mode.players) + 1)}/${mode.picks}` : d.phase === 'ban' ? 'Bannissement' : 'Équipes finales'}</h2>
        <div className="muted small">
          {d.phase === 'pick' && (myTurn ? 'À toi de choisir un personnage parmi les 3 proposés.' : `Le Joueur ${(actor ?? 0) + 1} choisit… (ordre : ${pickOrder(mode).slice(0, mode.players).map((x) => 'J' + (x + 1)).join(' → ')}, en boucle)`)}
          {d.phase === 'ban' && (diceDone ? (myTurn ? (mode.players === 2 ? 'Bannis un personnage de l’équipe ADVERSE (clique dessus).' : `Bannis un personnage du Joueur ${target + 1} (clique dessus).`) : `Le Joueur ${(actor ?? 0) + 1} bannit…`) : 'Lancer des D20 pour déterminer qui bannit en premier…')}
        </div>
        {err && <div className="error">{err}</div>}
      </div>
      <div className={`draft-main ${mode.players > 2 ? 'multi' : ''}`}>
        {slots(me)}
        <div className="draft-center"><div className="vs-mark"><span>VS</span></div>
          {d.phase === 'pick' && (
            <>
              <h3>{myTurn ? 'Tes 3 propositions' : `Propositions du Joueur ${(actor ?? 0) + 1}`}</h3>
              <div className="offers">
                {myTurn
                  ? d.offers.map((id, i) => <CharCard key={id} id={id} delay={i * 120} onClick={() => act(() => core.pick(id))} onInfo={() => setInfo(id)} />)
                  : [0, 1, 2].map((i) => <div key={i} className="slot hidden"><span>🔒</span><small>Propositions de l'adversaire : privées</small></div>)}
              </div>
            </>
          )}
          {d.phase === 'ban' && !lastDice && <div className="ban-order">{d.bans.map((b, i) => <div key={i}>Ban {i + 1} : J{b.by + 1} → <b>{getChar(b.target).name}</b></div>)}</div>}
          {d.phase === 'ban' && lastDice && (
            <>
              <h3>Jets de D20</h3>
              <Dice key={d.dice.length} rolls={lastDice.rolls} tie={lastDice.rolls[0] === lastDice.rolls[1]} final={d.dice.length > 0} />
              {d.dice.length > 1 && <div className="muted small">{d.dice.length - 1} égalité(s) précédente(s) : {d.dice.slice(0, -1).map((x) => x.rolls[0]).join(', ')}</div>}
              {diceDone && <div className="first-ban">Joueur {(d.firstBanner ?? 0) + 1} bannit en premier</div>}
              <div className="ban-order">{d.bans.map((b, i) => <div key={i}>Ban {i + 1} : J{b.by + 1} → <b>{getChar(b.target).name}</b></div>)}</div>
            </>
          )}
          <div className="history small">
            {d.offerHistory.filter((o) => o.picked && (o.player === me || d.phase !== 'pick')).map((o, i) => <div key={i}>J{o.player + 1} : {o.offers.map((x) => getChar(x).name).join(' / ')} → <b>{getChar(o.picked!).name}</b></div>)}
          </div>
        </div>
        {mode.players === 2 ? slots(others[0]) : <div className="others-col">{others.map((p) => slots(p))}</div>}
      </div>
      {info && <CharModal def={getChar(info)} onClose={() => setInfo(null)} />}
    </div>
  );
}

export function TeamsReveal({ h, onStart }: { h: Handle; onStart: () => void }) {
  const d = h.core.draft!;
  const { me } = h;
  const [info, setInfo] = useState<string | null>(null);
  const mode = MODES[d.mode];
  const order = [me, ...mode.teamOf.map((_, i) => i).filter((i) => i !== me)];
  return (
    <div className="draft reveal">
      <h2>ÉQUIPES FINALES</h2>
      <div className="reveal-teams">
        {order.map((p) => {
          const ally = p === me || mode.teamOf[p] === mode.teamOf[me];
          return (
          <div key={p} className={`team-col ${ally ? 'mine' : 'enemy'}`}>
            <h3>{p === me ? 'Ton équipe' : mode.players === 2 ? 'Adversaire' : `${ally ? 'Allié' : 'Adversaire'} (J${p + 1})`}</h3>
            {d.picks[p].map((id, i) => <CharCard key={id} id={id} delay={i * 250} state={d.teams![p].includes(id) ? (ally ? 'mine' : 'enemy') : 'banned'} onInfo={() => setInfo(id)} />)}
          </div>
          );
        })}
      </div>
      <div className="ban-order">{d.bans.map((b, i) => <span key={i}>Ban {i + 1} : J{b.by + 1} → <b>{getChar(b.target).name}</b>&nbsp;&nbsp;</span>)}</div>
      <button className="btn big" onClick={onStart}>⚔ COMMENCER LE COMBAT</button>
      {info && <CharModal def={getChar(info)} onClose={() => setInfo(null)} />}
    </div>
  );
}
