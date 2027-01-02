import { SimonUltimate, SIMON_ULTS } from './SimonUltimate';
import { CountBadge, MarkedCtx, SkinCtx, Portrait, asset, coinImg, spriteUrl } from './sprites';
import { SKINS, skinSkillKey } from '../data/skins';
import type { CharacterDef } from '../engine/types';
import { SKILLFX } from '../data/skillfx';
import { STAGES } from '../data/stages';
import { useSettings } from './settings';
import { isMuted, playSfx, playSfxSeq, setMuted } from './sfx';
import type { Sfx } from './sfx';
import { setMusic } from './music';
import { Volume } from './Volume';
import { FieldUnit, SkillIcon } from './Hud';
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

const SpeedCtx = createContext(1);
import { canAct, getAvailableSkills, getChar } from '../engine';
import type { Action, BattleEvent, BattleState, SkillDef, Unit } from '../engine';
import { CharModal, SkillDetail } from './CharModal';
import { SIN_COLOR, headPct, resLabel, statusList } from './format';
import { StatusChip } from './StatusIcon';
import type { Handle } from './handle';

// ---------- Rejeu animé des événements d'un tour ----------
interface Replay {
  events: BattleEvent[];
  i: number;
  cur: BattleEvent | null;
  hp: Record<string, number>;
  sp: Record<string, number>;
  dead: Record<string, boolean>;
  shield: Record<string, number>;
  stag: Record<string, boolean>;
  /** Dernier événement « de scène » affiché au centre (les événements mineurs ne le remplacent pas). */
  stage: BattleEvent | null;
  /** Qui attaque / clashe qui, pour surligner les cartes. */
  focus: { a: string; b: string | null; kind: 'clash' | 'hit' } | null;
}

// Durées (ms) à vitesse ×1 : volontairement lentes pour pouvoir lire. Les événements mineurs ne retardent presque pas.
const DUR: Partial<Record<BattleEvent['kind'], number>> = {
  turn: 700, speed: 0, skill: 1000, clash: 1500, clashRound: 2200, coin: 1000, damage: 700, status: 450, sanity: 0, heal: 700, stagger: 2000,
  death: 2400, transform: 3600, ultimate: 3000, resonance: 1400, info: 0, revive: 3000, win: 2000,
};
const STAGE_KINDS = new Set<BattleEvent['kind']>(['skill', 'clash', 'clashRound', 'coin', 'ultimate', 'transform', 'revive', 'stagger', 'death', 'win', 'resonance']);
/** Lignes du journal masquées en mode « compact ». */
const DETAIL_KINDS = new Set<BattleEvent['kind']>(['speed', 'sanity', 'coin', 'status', 'info', 'heal']);

const COIN_BREAK = new Set<BattleEvent['kind']>(['turn', 'skill', 'clash', 'clashRound', 'ultimate', 'transform']);
/** Style Limbus : toutes les pièces d'une attaque sont lancées en même temps ; on regroupe les événements 'coin' consécutifs d'un même attaquant. */
function annotateCoin(r: Replay, ev: BattleEvent): BattleEvent {
  const uid = (ev.data ?? {}).uid;
  let start = r.i;
  for (let k = r.i - 1; k >= 0; k--) {
    const e = r.events[k];
    if (COIN_BREAK.has(e.kind)) break;
    if (e.kind === 'coin' && (e.data ?? {}).uid === uid && (e.data ?? {}).target === (ev.data ?? {}).target) start = k;
  }
  const group: Record<string, unknown>[] = [];
  for (let k = start; k < r.events.length; k++) {
    const e = r.events[k];
    if (k > start && COIN_BREAK.has(e.kind)) break;
    if (e.kind === 'coin' && (e.data ?? {}).uid === uid && (e.data ?? {}).target === (ev.data ?? {}).target) group.push({ ...(e.data ?? {}), _i: k });
  }
  // dégâts infligés par cette pièce (événement 'damage' suivant, avant la prochaine pièce)
  let dmg: number | null = null;
  for (let k = r.i + 1; k < r.events.length; k++) {
    const e = r.events[k]; const ed = e.data ?? {};
    if (COIN_BREAK.has(e.kind) || (e.kind === 'coin' && ed.uid === uid && ed.target === (ev.data ?? {}).target)) break;
    if (e.kind === 'damage' && ed.from === uid && ed.coin === (ev.data ?? {}).coin && typeof ed.amount === 'number') { dmg = ed.amount as number; break; }
  }
  return { ...ev, data: { ...(ev.data ?? {}), group, curI: r.i, groupStart: start, first: start === r.i, dmg } };
}

/** Vitesse d'attaque selon le nombre de pièces : plus il y en a, plus l'attaque est rapide (×1 pour 1 pièce → ×3 à partir de 6). */
export const attackRate = (nCoins: number): number => Math.min(3, 1 + 0.4 * Math.max(0, nCoins - 1));

/**
 * Attaques de zone : le moteur résout une cible après l'autre ; pour l'affichage on regroupe par pièce
 * (pièce 1 sur les deux ennemis, puis pièce 2…) afin que les ennemis soient touchés en même temps.
 */
function groupAoe(events: BattleEvent[]): BattleEvent[] {
  const out: BattleEvent[] = [];
  let i = 0;
  while (i < events.length) {
    const e = events[i];
    if (!(e.kind === 'coin' && (e.data ?? {}).aoe)) { out.push(e); i++; continue; }
    const uid = (e.data ?? {}).uid;
    let end = i;
    while (end < events.length) {
      const x = events[end];
      if (COIN_BREAK.has(x.kind)) break;
      if (x.kind === 'coin' && (x.data ?? {}).uid !== uid) break;
      end++;
    }
    const run = events.slice(i, end);
    // chunks par cible : un chunk commence à chaque événement 'coin'
    const order: string[] = [];
    const chunks = new Map<string, BattleEvent[][]>();
    let curT: string | null = null;
    for (const x of run) {
      if (x.kind === 'coin') {
        curT = String((x.data ?? {}).target);
        if (!chunks.has(curT)) { chunks.set(curT, []); order.push(curT); }
        chunks.get(curT)!.push([x]);
      } else if (curT) {
        const arr = chunks.get(curT)!; arr[arr.length - 1].push(x);
      } else out.push(x);
    }
    const maxN = Math.max(...order.map((t) => chunks.get(t)!.length));
    for (let k = 0; k < maxN; k++) {
      const parts = order.map((t) => chunks.get(t)![k]).filter(Boolean);
      const coinsEv = parts.map((p) => p[0]);
      const rest = parts.flatMap((p) => p.slice(1));
      const targets = coinsEv.map((ce) => {
        const cd = ce.data ?? {};
        const dm = rest.find((x) => x.kind === 'damage' && (x.data ?? {}).from === cd.uid && (x.data ?? {}).coin === cd.coin && (x.data ?? {}).uid === cd.target);
        return { uid: cd.target, head: cd.head, dmg: dm ? (dm.data ?? {}).amount : undefined };
      });
      const combined: BattleEvent[] = [
        { ...coinsEv[0], data: { ...(coinsEv[0].data ?? {}), aoeTargets: targets } },
        ...coinsEv.slice(1).map((ce) => ({ ...ce, data: { ...(ce.data ?? {}), follow: true } })),
        ...rest,
      ];
      // tous les événements intermédiaires s'enchaînent sans pause : les ennemis encaissent ensemble
      combined.forEach((x, j) => { if (j >= 1 && j < combined.length - 1) combined[j] = { ...x, data: { ...(x.data ?? {}), quick: true } }; });
      out.push(...combined);
    }
    i = end;
  }
  return out;
}

function stepReplay(r: Replay): Replay {
  const ev0 = r.events[r.i];
  const ev = ev0.kind === 'coin' ? annotateCoin(r, ev0) : ev0;
  const n: Replay = { ...r, i: r.i + 1, cur: ev, hp: { ...r.hp }, sp: { ...r.sp }, dead: { ...r.dead }, stag: { ...r.stag }, shield: { ...r.shield } };
  const d = ev.data ?? {};
  if (STAGE_KINDS.has(ev.kind) && !(ev.kind === 'clash' && !(d.a && d.b)) && !(ev.kind === 'coin' && d.follow)) n.stage = ev; // pas d'écran « X remporte le Clash »
  if (ev.kind === 'turn') n.focus = null;
  if (ev.kind === 'skill' && typeof d.uid === 'string') n.focus = { a: d.uid, b: typeof d.target === 'string' ? d.target : null, kind: 'hit' };
  if ((ev.kind === 'clash' || ev.kind === 'clashRound') && typeof d.a === 'string' && typeof d.b === 'string') n.focus = { a: d.a, b: d.b, kind: 'clash' };
  if ((ev.kind === 'damage' || ev.kind === 'heal') && typeof d.hp === 'number' && typeof d.uid === 'string') n.hp[d.uid] = d.hp as number;
  if (ev.kind === 'sanity' && typeof d.sp === 'number') n.sp[d.uid as string] = d.sp as number;
  // Shield : gagné par 'status', absorbé par 'damage', disparaît en fin de tour (au début du tour suivant)
  if (ev.kind === 'turn') n.shield = {};
  if (ev.kind === 'status' && d.status === 'shield' && typeof d.uid === 'string') n.shield[d.uid] = (n.shield[d.uid] ?? 0) + Number(d.potency ?? 0);
  if (ev.kind === 'damage' && typeof d.shield === 'number' && typeof d.uid === 'string') n.shield[d.uid] = Math.max(0, (n.shield[d.uid] ?? 0) - d.shield);
  if (ev.kind === 'death') { n.dead[d.uid as string] = true; n.hp[d.uid as string] = 0; }
  if (ev.kind === 'stagger' && d.uid) n.stag[d.uid as string] = !d.recover;
  return n;
}

// ---------- Pièce animée ----------
export function Coin({ head, label, sub, unbreakable, done, delay }: { head: boolean | null; label?: string; sub?: string; unbreakable?: boolean; done?: boolean; delay?: number }) {
  const st = head === null ? 'idle pending' : done ? (head ? 'done-head' : 'done-tails') : head ? 'flip-head' : 'flip-tails';
  return (
    <div className="coin-wrap">
      <div className={`coin ${unbreakable ? 'unb' : ''} ${st}`} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
        <div className="face front"><img src={coinImg(unbreakable ? 'unbreakable' : 'heads')} alt="Head" draggable={false} /></div>
        <div className="face back"><img src={coinImg(unbreakable ? 'unbreakable' : 'tails')} alt="Tails" draggable={false} /></div>
      </div>
      {label && <div className={`coin-label ${head ? 'head' : 'tails'}`}>{label}</div>}
      {sub && <small>{sub}</small>}
    </div>
  );
}

/** Équipe du joueur local (alliés à gauche, tous les autres à droite). */
const MyTeamCtx = createContext(0);

// ---------- Carte d'unité ----------
type Role = 'clash' | 'attack' | 'target' | null;
const ROLE_LABEL: Record<Exclude<Role, null>, string> = { clash: '⚔ EN CLASH', attack: '➤ ATTAQUE', target: '◎ CIBLE' };

const shieldOf = (u: Unit): number => Math.max(0, Math.round(u.statuses['shield']?.potency ?? 0));

function UnitCard({ upgraded, u, view, selected, targetable, onClick, onInfo, floats, acting, role, aim, incoming, me }: {
  upgraded?: SkillDef[]; me: number; u: Unit; view: { hp: number; sp: number; dead: boolean; stag: boolean }; selected: boolean; targetable: boolean; acting: boolean;
  onClick: () => void; onInfo: () => void; floats: { key: string; text: string; cls: string }[];
  role?: Role; aim?: string | null; incoming?: string[];
}) {
  const tm = useContext(MyTeamCtx);
  const d = getChar(u.charId);
  const hpPct = Math.max(0, (view.hp / u.maxHp) * 100);
  const spPct = ((view.sp + 45) / 90) * 100;
  const sts = statusList(u);
  return (
    <div className={`unit ${selected ? 'selected' : ''} ${targetable ? 'targetable' : ''} ${view.dead ? 'dead' : ''} ${view.stag ? 'stagger' : ''} ${acting ? 'acting' : ''} ${u.flags['super'] ? 'super' : ''} ${role ? 'role-' + role : ''}`}
      style={{ ['--accent' as string]: d.color }} onClick={onClick}>
      {role && <div className={`role-tag ${role}`}>{ROLE_LABEL[role]}</div>}
      {targetable && !selected && <div className="aim-prompt">🎯 CLIQUE POUR CIBLER</div>}
      {selected && targetable && <div className="aim-prompt chosen">🎯 CIBLE CHOISIE</div>}
      {u.statuses['prescript_target'] && <img className="idx-badge" src={asset('ui/index.png')} alt="Prescript" title="Cible du Prescript de Yi Sang ce tour" draggable={false} />}
      <div className="floats">{floats.map((f) => <span key={f.key} className={`float ${f.cls}`}>{f.text}</span>)}</div>
      <div className="unit-top">
        <Portrait def={d} unit={u} pose={acting ? 'attack' : 'idle'} flip={u.team !== tm} size="lg" />
        <div className="unit-name">
          <b>{d.name}{u.flags['super'] ? ' ✦SUPER' : ''}</b>
          <span className="muted small">{`J${u.owner + 1}`}{u.owner !== me && u.team === tm ? ' (allié)' : ''} · Speed <b className="speed">{u.speed}</b>{u.hand.length > 0 && !view.dead ? <> · main {u.hand.map((x, i) => <b key={i} className={`tier t-${x}`}>{x.toUpperCase()}</b>)}</> : null}</span>
        </div>
        <button className="info" onClick={(e) => { e.stopPropagation(); onInfo(); }} title="Stats et compétences">ⓘ</button>
      </div>
      <div className="bar hp" title="Barre blanche = seuil de Stagger : quand les PV passent dessous, l'unité est sonnée.">
        <i style={{ width: `${hpPct}%` }} />
        {d.staggerThresholds.map((t, k) => (u.staggerBroken.includes(k) ? null : <b key={k} className="thr" style={{ left: `${Math.min(100, t + u.thresholdBonus)}%` }} title={`Seuil de Stagger : ${t + u.thresholdBonus} % PV`} />))}
        {shieldOf(u) > 0 && <em className="shield-seg" style={{ width: `${Math.min(100, (shieldOf(u) / u.maxHp) * 100)}%` }} />}
        <span>{view.hp} / {u.maxHp}{shieldOf(u) > 0 ? ` · 🛡 ${shieldOf(u)}` : ''}</span></div>
      <div className="bar sp" title={`Sanity ${view.sp} → Head ${headPct(view.sp)}%`}><i style={{ left: view.sp < 0 ? `${spPct}%` : '50%', width: `${Math.abs(view.sp) / 90 * 100}%`, background: view.sp < 0 ? '#9b2c5e' : '#2aa6c9' }} /><u /><span>SP {view.sp > 0 ? '+' : ''}{view.sp} · Head {headPct(view.sp)}%</span></div>
      {d.resources.map((r) => {
        const v = u.res[r.key] ?? 0;
        if (r.unbounded) return <div key={r.key} className="gauge" title={r.desc}><span>{r.label} <b>{v}</b></span><div className="mini"><i style={{ width: `${(v / (v + 150)) * 100}%`, background: r.color }} /></div></div>;
        return r.max <= 9 ? (
          <div key={r.key} className={`gauge pips${r.bullets ? ' bullets' : ''}`} title={r.desc}><span>{r.counter ? `${r.label} ${v}/${r.max}` : r.label}</span>{Array.from({ length: r.max }, (_, i) => <em key={i} className={i < v ? 'on' : ''} style={i < v ? { background: r.color } : undefined} />)}</div>
        ) : (
          <div key={r.key} className="gauge" title={r.desc}><span>{r.label} {v}{r.suffix ?? ''}/{r.max}{r.suffix ?? ''}</span><div className="mini"><i style={{ width: `${(v / r.max) * 100}%`, background: r.color }} /></div></div>
        );
      })}
      {upgraded && upgraded.length > 0 && !view.dead && (
        <div className="upgraded-line" title="Version améliorée de la S3 : disponible ce tour">
          {upgraded.map((k) => <span key={k.id} className="upg" style={{ borderColor: SIN_COLOR[k.sin] }} title={k.description}>★ {k.slot.toUpperCase()} améliorée : <b>{k.name.split(' — ')[0]}</b> · {k.coins.length}×</span>)}
        </div>
      )}
      {aim && <div className="plan-line">➤ {aim}</div>}
      {incoming && incoming.length > 0 && <div className="plan-line in">◎ ciblé par {incoming.join(', ')}</div>}
      <div className="status-row">
        {view.stag && <span className="badge debuff">STAGGER</span>}
        {u.invulnerable && <span className="badge buff">INVULNÉRABLE</span>}
        {sts.map((s) => <StatusChip key={s.id + s.next} s={s} />)}
      </div>
    </div>
  );
}

// ---------- Scène centrale ----------
/** Chronologie d'un round de clash (ms) : arrivée au centre, puis les pièces sont lancées une par une ; la puissance monte à l'atterrissage de chaque pièce. */
const CLASH_T0 = 500, CLASH_GAP = 500;
const clashVerdictAt = (n: number) => CLASH_T0 + Math.max(0, n - 1) * CLASH_GAP + 700 + 350;

/** Badge de puissance façon Limbus : démarre à la Base Power puis monte à chaque pièce Head. */
function PowerBadge({ base, steps, cp: cpIn }: { base: number; steps: number[]; cp?: number }) {
  const spd = useContext(SpeedCtx);
  const [v, setV] = useState(base);
  const [pop, setPop] = useState(0);
  useEffect(() => {
    setV(base);
    const ts: ReturnType<typeof setTimeout>[] = [];
    let prev = base;
    steps.forEach((val, i) => {
      if (val !== prev) { const x = val; ts.push(setTimeout(() => { setV(x); setPop((n) => n + 1); }, (CLASH_T0 + i * CLASH_GAP + 700 + 60) / spd)); prev = val; }
    });
    return () => ts.forEach(clearTimeout);
  }, [base, steps, spd]);
  const first = steps.find((x, i) => x !== (i === 0 ? base : steps[i - 1]));
  const delta = cpIn !== undefined ? cpIn : first !== undefined ? first - base : 0; // +Coin Power toujours affiché, même si toutes les pièces sont Tails
  const finalV = steps.length ? steps[steps.length - 1] : base;
  return (
    <div className="badge-wrap">
      {delta > 0 && <small className="cp">+{delta}</small>}
      <div className={`badge ${v === finalV && pop > 0 ? 'final' : ''}`}><b key={pop}>{v}</b></div>
    </div>
  );
}

// ---------- Scène de combat (style Limbus) ----------
interface ArenaFighter {
  u: Unit; def: ReturnType<typeof getChar>; skillId?: string; slot?: string; tag?: string; power?: number | string; pips?: number;
  anim?: string; pose?: 'idle' | 'attack' | 'hurt'; reveal?: boolean; dmg?: number; coinDelay?: number; cp?: number; base?: number; steps?: number[]; losePips?: number; fx?: { id: string; n: number; rate: number }; color?: string; count?: number; unb?: boolean[]; dmgKey?: number; idx?: boolean;
  coins?: { head: boolean | null; unb?: boolean; done?: boolean; cur?: boolean }[];
}
const HpCtx = createContext<Record<string, number> | null>(null);
function FightHp({ u }: { u: Unit }) {
  const live = useContext(HpCtx);
  const hp = Math.max(0, Math.round(live?.[u.uid] ?? u.hp));
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, u.maxHp)) * 100));
  return (
    <div className="f-hp" title={`${hp}/${u.maxHp} PV`}>
      <div className="f-hp-bar">
        <i style={{ width: `${pct}%` }} />
        {getChar(u.charId).staggerThresholds.map((t, k) => (u.staggerBroken.includes(k) ? null : <b key={k} className="f-thr" style={{ left: `${Math.min(100, t + u.thresholdBonus)}%` }} title={`Seuil de Stagger : ${t + u.thresholdBonus} % PV`} />))}
      </div>
      <span>{hp}<small>/{u.maxHp}</small></span>
    </div>
  );
}
/** Skins : l'attaquant s'arrête à la portée réelle de son animation (au lieu d'une distance fixe) pour que le coup touche la cible. */
function holdStyle(skins: Record<string, string>, f: { u: Unit; def: CharacterDef; skillId?: string | null; anim?: string }): Record<string, string> {
  const key = skins[`${f.u.owner}:${f.def.id}`];
  if (!key || !f.skillId || !f.anim?.includes('strike')) return {};
  // Reste tout près de la cible pendant TOUTE l'animation (l'arme la touche), puis revient.
  const sk = f.def.skills.find((x) => x.id === f.skillId);
  const k = skinSkillKey(SKINS[key], f.def.id, sk);
  const ms = k ? SKINS[key].skills[k].reduce((a, c) => a + c.ms, 0) : 1500;
  const dur = Math.min(6, Math.max(2.2, (ms + 1000) / 1000));
  return { ['--hold' as string]: '170px', ['--dur' as string]: `${dur.toFixed(2)}s`, ['--dly' as string]: `${Math.round(dur * 160 + 80)}ms` };
}

function Arena({ cls, l, r, r2, me, title, note, spark, slash, sin, tv, rate = 1, tick = 0 }: { tv?: number; tick?: number; rate?: number; r2?: ArenaFighter | null; cls: string; l: ArenaFighter | null; r: ArenaFighter | null; me: number; title?: string; note?: string; spark?: boolean; slash?: 'l' | 'r'; sin?: string }) {
  const skinCtx = useContext(SkinCtx);
  const tm = useContext(MyTeamCtx);
  const one = (f: ArenaFighter | null, side: 'l' | 'r', extra = '') => {
    if (!f) return null;
    const mine = f.u.team === tm;
    return (
      <div className={`fgt ${side} ${extra} ${f.anim ?? ''} ${mine ? 'mine' : 'enemy'}`} style={{ ...(f.color ? { ['--c' as string]: f.color } : {}), ...holdStyle(skinCtx, f) }}>
        {f.coins && (
          <div className="f-coins" style={{ ['--cs' as string]: `${f.coins.length <= 5 ? 30 : Math.max(18, Math.floor(290 / f.coins.length) - 4)}px` }}>
            {f.coins.map((c, i) => <div key={i + (c.cur ? 'c' : c.done ? 'd' : 'p')} className={`coin-slot ${c.cur ? 'cur' : ''} ${c.done ? (c.head ? 'res-h' : 'res-t') : ''}`}><Coin head={c.head} done={c.done} unbreakable={c.unb} delay={f.anim?.startsWith('rd-') ? CLASH_T0 + i * CLASH_GAP : 0} /></div>)}
          </div>
        )}
        {f.tag && <div className="tag"><span>{f.tag}</span></div>}
        {f.power !== undefined && (f.steps ? <PowerBadge base={f.base ?? 0} steps={f.steps} cp={f.cp} /> : (
          <div className="badge-wrap" key={`bw${f.dmgKey ?? 0}`}>
            {f.cp !== undefined && f.cp > 0 && <small className="cp">+{f.cp}</small>}
            <div className={`badge ${f.reveal ? 'reveal' : ''}`}><b>{String(f.power)}</b></div>
          </div>
        ))}
        {f.idx && <img className="idx-icon" src={asset('ui/index.png')} alt="Prescript" title="Prescript exécuté : cible désignée par l'Index" draggable={false} />}
        {shieldOf(f.u) > 0 && <div className="shield-fx" title="Shield"><b>🛡 {shieldOf(f.u)}</b></div>}
        <Portrait key={f.fx ? 'fx' : (skinCtx[`${f.u.owner}:${f.def.id}`] || f.def.id === 'goku' || f.def.id === 'natsu') && f.pose === 'attack' ? `sk${f.skillId}` : `pt${f.dmgKey ?? 0}`} fx={f.fx ? { id: f.fx.id, ms: (f.fx.n * (DUR.coin ?? 700)) / f.fx.rate / spd } : null} def={f.def} unit={f.u} pose={f.pose ?? (f.anim?.startsWith('struck') || f.anim === 'rd-lost' ? 'hurt' : 'idle')} skillId={f.skillId} slot={f.slot} flip={side === 'r'} size="xl" className="sprite" bare />
        <FightHp u={f.u} />
        {(
          <div className="foot">
            {f.count !== undefined && f.count > 0 && <CountBadge n={f.count} className="cb" />}
            {f.pips !== undefined && f.pips > 0 && f.count === undefined && (
              <div className="cb-stack">
                <CountBadge n={f.pips} className={`cb ${f.losePips ? 'cb-pre' : ''}`} />
                {!!f.losePips && f.pips - f.losePips > 0 && <CountBadge n={f.pips - f.losePips} className="cb cb-post" />}
              </div>
            )}
            {f.pips !== undefined && f.pips > 0 && (
              <div className="pips">{Array.from({ length: Math.min(f.pips, 10) }, (_, i) => {
                const lostIdx = f.losePips && f.unb ? f.unb.findIndex((x) => !x) : f.losePips ? f.pips! - 1 : -1;
                return <img key={i} className={`${i === lostIdx ? 'lose' : ''} ${f.unb?.[i] ? 'unb' : ''}`} src={coinImg(f.unb?.[i] ? 'unbreakable' : 'heads')} alt="" draggable={false} />;
              })}</div>
            )}
          </div>
        )}
        {f.dmg !== undefined && <div className="dmgnum" key={`${f.dmg}-${f.dmgKey ?? 0}`}>{f.dmg}</div>}
      </div>
    );
  };
  const spd = useContext(SpeedCtx);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Toute la scène (CSS) suit la vitesse choisie : sinon elle serait coupée à ×2 / ×4.
    const el = root.current;
    if (!el || typeof el.getAnimations !== 'function') return;
    el.getAnimations({ subtree: true }).forEach((a) => { a.playbackRate = spd * rate; });
    const an = el.getAnimations();
    an.forEach((a) => { a.playbackRate = spd * rate; });
  }); // à chaque rendu : la scène reste montée pendant toute l'attaque et de nouvelles animations démarrent à chaque pièce
  return (
    <div ref={root} className={`stage fightx ${cls}`} style={{ ...(sin ? { ['--sin' as string]: sin } : {}), ...(tv !== undefined ? { ['--tv' as string]: `${tv}ms` } : {}) }}>
      <div className="ground" />
      {title && <div className="clash-title">{title}</div>}
      {one(l, 'l')}
      {one(r2 ?? null, r2 && r2.u.team !== tm ? 'r' : 'l', 'b2')}
      {one(r, 'r')}
      {spark && <i className="spark big" />}
      {slash && <i key={`sl${tick}`} className={`slash on-${slash}`} />}
      {note && <div className="clash-note reveal">{note}</div>}
    </div>
  );
}

/** Yi Sang frappe la cible du Prescript avec une compétence de base : l'icône de l'Index apparaît sur l'attaque. */
const prescriptHit = (a: Unit | undefined, t: Unit | undefined, slot?: string): boolean =>
  !!a && !!t && a.charId === 'yisang' && a.flags['prescriptTarget'] === t.uid && ['s1', 's2', 's3'].includes(slot ?? '');

const DRILL_SKILL = /^sim_(gs1|gs3|gex|ts1|ts3|tex)$/;
const isDrill = (...ids: unknown[]): boolean => ids.some((x) => typeof x === 'string' && DRILL_SKILL.test(x));

function Stage({ ev, battle, me }: { ev: BattleEvent | null; battle: BattleState; me: number }) {
  if (!ev) return <div className="stage idle"><span className="muted">Choisis tes compétences</span></div>;
  const d = ev.data ?? {};
  const name = (uid: unknown) => (typeof uid === 'string' ? getChar(battle.units.find((u) => u.uid === uid)?.charId ?? 'sonic').name : '');
  if (ev.kind === 'transform' && d.ssj === true && battle.units.find((u) => u.uid === d.uid)?.charId === 'goku') {
    return <div className="stage banner transform goku-tf" key={`${ev.text}${battle.turn}`}><img className="tf-gif" src={asset('sprites/goku/v4_transform.webp')} alt="Goku se transforme" /></div>;
  }
  if (ev.kind === 'ultimate' && typeof d.skill === 'string' && SIMON_ULTS[d.skill]) {
    const cfg = SIMON_ULTS[d.skill];
    const sname = getChar('simon').skills.find((k) => k.id === d.skill)?.name ?? ev.text;
    return <SimonUltimate key={ev.text + battle.turn} kind={cfg.kind} title={sname} quote={cfg.quote} />;
  }
  if (ev.kind === 'ultimate' || ev.kind === 'transform' || ev.kind === 'revive') {
    return <div className={`stage banner ${ev.kind}`} key={ev.text}><div className="big-text">{ev.text}</div></div>;
  }
  const U = (uid: unknown) => battle.units.find((x) => x.uid === uid);
  const sideOf = (u?: Unit): 'l' | 'r' => (u && u.team === battle.teamOf[me] ? 'l' : 'r');
  const skOf = (u: Unit | undefined, id: unknown) => (u ? getChar(u.charId).skills.find((k) => k.id === id) : undefined);
  const colorOf = (u: Unit | undefined, id: unknown) => { const k = skOf(u, id); return k ? SIN_COLOR[k.sin as keyof typeof SIN_COLOR] : undefined; };
  const mk = (u: Unit | undefined, o: Partial<ArenaFighter> = {}): ArenaFighter | null => (u ? { u, def: getChar(u.charId), ...o } : null);
  const place = (a: ArenaFighter | null, b: ArenaFighter | null) => {
    const A = a && sideOf(a.u) === 'l' ? a : b && sideOf(b.u) === 'l' ? b : null;
    const B = a && sideOf(a.u) === 'r' ? a : b && sideOf(b.u) === 'r' ? b : null;
    if (A && B) return { l: A, r: B };
    // deux unités du même camp (rare) : a à gauche, b à droite
    return { l: a, r: b };
  };
  if (ev.kind === 'skill') {
    const au = U(d.uid), tu = U(d.target);
    const sk = skOf(au, d.skill);
    const sin = (d.sin as keyof typeof SIN_COLOR) ?? 'wrath';
    const A = mk(au, { skillId: String(d.skill ?? ''), slot: sk?.slot, tag: sk?.name, pips: sk?.coins.length, count: sk?.coins.length, anim: 'ready', unb: Array.isArray(d.unb) ? (d.unb as boolean[]) : sk?.coins.map((c) => !!c.unbreakable), power: sk?.basePower, color: sk ? SIN_COLOR[sk.sin as keyof typeof SIN_COLOR] : undefined , idx: prescriptHit(au, tu, sk?.slot) });
    const T = tu && tu.uid !== au?.uid ? mk(tu, { anim: 'idle' }) : null;
    const { l, r } = place(A, T);
    return <Arena key={ev.text} cls="intro" sin={SIN_COLOR[sin]} l={l} r={r} me={me} />;
  }
  if (ev.kind === 'clash') {
    if (d.a && d.b) {
      const ua = U(d.a), ub = U(d.b), ska = skOf(ua, d.aSkill), skb = skOf(ub, d.bSkill);
      const A = mk(ua, { skillId: String(d.aSkill), slot: ska?.slot, tag: ska?.name, pips: ska?.coins.length, count: ska?.coins.length, unb: Array.isArray(d.aU) ? (d.aU as boolean[]) : undefined, power: ska?.basePower, anim: 'ready', color: ska ? SIN_COLOR[ska.sin as keyof typeof SIN_COLOR] : undefined });
      const B = mk(ub, { skillId: String(d.bSkill), slot: skb?.slot, tag: skb?.name, pips: skb?.coins.length, count: skb?.coins.length, unb: Array.isArray(d.bU) ? (d.bU as boolean[]) : undefined, power: skb?.basePower, anim: 'ready', color: skb ? SIN_COLOR[skb.sin as keyof typeof SIN_COLOR] : undefined });
      const { l, r } = place(A, B);
      const dr = isDrill(d.aSkill, d.bSkill);
      return <Arena key={ev.text} cls={`clash-intro${dr ? ' drill-clash' : ''}`} l={l} r={r} me={me} title={dr ? '⚔ DRILL CLASH ⚔' : '⚔ CLASH ⚔'} />;
    }
    return <div className="stage clash result" key={ev.text}><b>{ev.text}</b></div>;
  }
  if (ev.kind === 'clashRound') {
    const ah = (d.aHeads as boolean[]) ?? [], bh = (d.bHeads as boolean[]) ?? [];
    const ua = U(d.a), ub = U(d.b);
    const res = (mine: 'a' | 'b') => (d.tie ? 'tie' : d.loser === mine ? 'lost' : 'won');
    const A = mk(ua, { pose: 'attack', skillId: typeof d.aSkill === 'string' ? d.aSkill : undefined, unb: d.aU as boolean[] | undefined, color: colorOf(ua, d.aSkill), power: d.aPower as number, base: d.aBase as number, steps: d.aSteps as number[], cp: d.aCP as number | undefined, pips: Number(d.aPre ?? d.aCoins), losePips: Number(d.aPre ?? d.aCoins) - Number(d.aCoins), coins: ah.map((h, i) => ({ head: h, unb: (d.aU as boolean[] | undefined)?.[i] })), coinDelay: 430, anim: 'rd-' + res('a'), reveal: true });
    const B = mk(ub, { pose: 'attack', skillId: typeof d.bSkill === 'string' ? d.bSkill : undefined, unb: d.bU as boolean[] | undefined, color: colorOf(ub, d.bSkill), power: d.bPower as number, base: d.bBase as number, steps: d.bSteps as number[], cp: d.bCP as number | undefined, pips: Number(d.bPre ?? d.bCoins), losePips: Number(d.bPre ?? d.bCoins) - Number(d.bCoins), coins: bh.map((h, i) => ({ head: h, unb: (d.bU as boolean[] | undefined)?.[i] })), coinDelay: 430, anim: 'rd-' + res('b'), reveal: true });
    const { l, r } = place(A, B);
    const tv = clashVerdictAt(Math.max(ah.length, bh.length));
    return <Arena key={ev.text + String(d.aPower) + String(d.bPower)} tv={tv} cls={`round${isDrill(d.aSkill, d.bSkill) ? ' drill-clash' : ''}`} l={l} r={r} me={me} note={d.tie ? 'ÉGALITÉ — aucune pièce perdue' : ev.text.split('—')[1]?.split('. Pièces')[0]} spark />;
  }
  if (ev.kind === 'coin') {
    const group = (d.group as Record<string, unknown>[] | undefined) ?? [d];
    const curI = d.curI as number | undefined;
    const cur = group.find((g) => g._i === curI) ?? group[0];
    const au = U(d.uid), tu = U(d.target);
    const sk = skOf(au, d.skill);
    const all = Boolean(d.all);
    const coins = group.map((g) => {
      const gi = g._i as number | undefined;
      // « tous d'un coup » : toutes les pièces sont lancées à la 1re frappe, puis restent affichées pendant les frappes suivantes
      const done = all ? !d.first : gi !== undefined && curI !== undefined && gi < curI;
      const pending = !all && gi !== undefined && curI !== undefined && gi > curI;
      return { head: pending ? null : Boolean(g.head), unb: Boolean(g.unbreakable), done, cur: !all && g === cur };
    });
    const A = mk(au, { pips: group.length, unb: group.map((g) => Boolean(g.unbreakable)), cp: typeof cur.cp === 'number' ? (cur.cp as number) : undefined, color: colorOf(au, d.skill), skillId: typeof d.skill === 'string' ? d.skill : undefined, slot: sk?.slot, coins, coinDelay: 0, power: cur.power as number, anim: typeof d.skill === 'string' && SKILLFX[d.skill] ? 'strike fxatk' : 'strike', fx: typeof d.skill === 'string' && SKILLFX[d.skill] ? { id: d.skill, n: group.length, rate: attackRate(group.length) } : undefined, pose: 'attack', reveal: true, dmgKey: curI , idx: prescriptHit(au, tu, sk?.slot) });
    const hasT = tu && tu.uid !== au?.uid;
    const T = hasT ? mk(tu, { anim: cur.head ? 'struck-hard' : 'struck-soft', dmg: typeof d.dmg === 'number' && d.dmg > 0 ? (d.dmg as number) : undefined, dmgKey: curI }) : null;
    const aoeT = d.aoeTargets as { uid: string; head: boolean; dmg?: number }[] | undefined;
    const rate = attackRate(group.length);
    if (aoeT && aoeT.length > 1 && au) {
      const tf = aoeT.map((t) => mk(U(t.uid), { anim: t.head ? 'struck-hard' : 'struck-soft', dmg: typeof t.dmg === 'number' && t.dmg > 0 ? t.dmg : undefined, dmgKey: curI }));
      const A2 = { ...A!, anim: 'strike aoe' };
      const first = tf[0], second = tf[1];
      const { l, r } = place(A2, first);
      return <Arena key={'cg' + String(d.groupStart ?? curI)} tick={curI} rate={rate} cls={'hit par' + (Number(curI ?? 0) % 2) + (cur.head ? ' is-head' : ' is-tails')} l={l} r={r} r2={second} me={me} slash={first ? sideOf(first.u) : undefined} />;
    }
    const { l, r } = place(A, T);
    return <Arena key={'cg' + String(d.groupStart ?? curI)} tick={curI} rate={rate} cls={'hit par' + (Number(curI ?? 0) % 2) + (cur.head ? ' is-head' : ' is-tails')} l={l} r={r} me={me} slash={hasT ? sideOf(tu) : undefined} />;
  }
  if (ev.kind === 'stagger' || ev.kind === 'death' || ev.kind === 'win' || ev.kind === 'resonance')
    return <div className={`stage toast ${ev.kind}`} key={ev.text}><b>{ev.text}</b></div>;
  return <div className={`stage toast ${ev.kind}`} key={ev.text}><span>{ev.text}</span></div>;
}

// ---------- Écran de combat ----------
/** Décor du combat : réglage « aléatoire » = même décor des deux côtés (tiré de la graine partagée). */
function stageFor(setting: string, seed: number | null): string | null {
  if (setting === 'none' || !STAGES.length) return null;
  const id = STAGES.includes(setting) ? setting : STAGES[Math.abs(Math.imul((seed ?? 0) ^ 0x9e3779b9, 2654435761) >>> 0) % STAGES.length];
  return asset(`stages/${id}.webp`);
}
/** Couleur moyenne et luminosité du bas du décor (miniature) : sert à fondre les sprites dans l'image. */
function useStageGrade(url: string | null): CSSProperties {
  const [g, setG] = useState<{ r: number; g: number; b: number; l: number } | null>(null);
  useEffect(() => {
    setG(null);
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 32; c.height = 20;
        const x = c.getContext('2d'); if (!x) return;
        x.drawImage(img, 0, 0, 32, 20);
        const d = x.getImageData(0, 8, 32, 12).data; // 60 % du bas
        let r = 0, gg = 0, b = 0; const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
        r /= n; gg /= n; b /= n;
        setG({ r, g: gg, b, l: (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255 });
      } catch { /* image non lisible : pas d'étalonnage */ }
    };
    img.src = url.replace(/stages\/(s\d+\.webp)$/, 'stages/t/$1');
  }, [url]);
  if (!g) return {};
  const br = Math.min(1.08, Math.max(0.72, 0.68 + g.l * 1.6));
  const mx = Math.max(g.r, g.g, g.b, 1);
  const k = 255 / mx; // teinte normalisée (couleur dominante, lumineuse)
  return {
    '--sg-b': br.toFixed(2),
    '--sg-s': g.l < 0.25 ? '0.88' : '0.97',
    '--sg-rim': `rgb(${Math.round(g.r * k)} ${Math.round(g.g * k)} ${Math.round(g.b * k)} / .55)`,
    '--sg-sh': (0.45 + (1 - g.l) * 0.35).toFixed(2),
  } as CSSProperties;
}
export function BattleScreen({ h }: { h: Handle }) {
  const { core, me } = h;
  const battle = core.battle!;
  const stageSetting = useSettings().stage;
  const inDomain = battle.units.some((x) => x.alive && Number(x.flags['domain'] ?? 0) > 0);
  const stageUrl = inDomain ? asset('stages/mahito_domain.webp') : stageFor(stageSetting, core.seed);
  const grade = useStageGrade(stageUrl);
  const [selected, setSelected] = useState<string | null>(null);
  const [plan, setPlan] = useState<Record<string, { skillId: string; target: string | null }>>({});
  const [armorMenu, setArmorMenu] = useState<string | null>(null);
  const [spellMenu, setSpellMenu] = useState<string | null>(null);
  const [spellPlan, setSpellPlan] = useState<Record<string, string[]>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [rp, setRp] = useState<Replay | null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [detail, setDetail] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const seen = useRef(core.resolved);
  const logRef = useRef<HTMLDivElement>(null);

  // Démarre un rejeu quand un nouveau tour a été résolu.
  useEffect(() => {
    if (core.resolved !== seen.current && core.prevBattle) {
      seen.current = core.resolved;
      const p = core.prevBattle;
      const hp: Record<string, number> = {}, sp: Record<string, number> = {}, dead: Record<string, boolean> = {}, stag: Record<string, boolean> = {};
      p.units.forEach((u) => { hp[u.uid] = u.hp; sp[u.uid] = u.sp; dead[u.uid] = !u.alive; stag[u.uid] = u.staggered; });
      setPlan({}); setSpellPlan({}); setSelected(null); setPreview(null);
      setRp({ events: groupAoe(core.lastEvents), i: 0, cur: null, hp, sp, dead, stag, shield: {}, stage: null, focus: null });
    }
  });

  useEffect(() => {
    if (!rp || paused) return;
    if (rp.i >= rp.events.length) {
      const t = setTimeout(() => setRp(null), speed >= 8 ? 0 : 1200 / speed);
      return () => clearTimeout(t);
    }
    const cd = (rp.cur?.data ?? {}) as Record<string, unknown>;
    const nCoins = Math.max((cd.aHeads as unknown[] | undefined)?.length ?? 1, (cd.bHeads as unknown[] | undefined)?.length ?? 1);
    // Un round de clash dure jusqu'au verdict (pièces lancées une par une) + 0,9 s (animation du verdict puis 0,5 s d'attente) ; les écrans « X remporte le Clash » sont supprimés.
    const delay = !rp.cur ? 0
      : rp.cur.kind === 'clashRound' ? clashVerdictAt(nCoins) + 900
      : rp.cur.kind === 'clash' && !cd.a ? 150
      : cd.quick ? 0
      : rp.cur.kind === 'coin' && cd.all && !cd.first ? 260
      : rp.cur.kind === 'coin' ? DUR.coin! / attackRate(((cd.group as unknown[] | undefined)?.length) ?? 1)
      : (DUR[rp.cur.kind] ?? 300);
    const t = setTimeout(() => setRp((r) => (r ? stepReplay(r) : r)), speed >= 8 ? 0 : delay / speed);
    return () => clearTimeout(t);
  }, [rp, speed, paused]);
  // Effets sonores synchronisés avec le replay
  useEffect(() => {
    const ev = rp?.cur;
    if (!rp || !ev) return;
    const fast = speed >= 8; // « Passer » : pas de bruit de pièces, mais les Stagger restent audibles
    const d = (ev.data ?? {}) as Record<string, unknown>;
    const ts: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, s: Parameters<typeof playSfx>[0]) => ts.push(setTimeout(() => playSfx(s), fast ? 0 : ms / speed));
    if (fast && ev.kind !== 'stagger') return;
    if (Array.isArray(d.voice)) {
      // Répliques de personnage (ex. le décompte de Miku) : jouées à la suite.
      const names = (d.voice as string[]).filter((x): x is Sfx => typeof x === 'string');
      let stopVoice: (() => void) | undefined;
      ts.push(setTimeout(() => { stopVoice = playSfxSeq(names); }, 0));
      return () => { ts.forEach(clearTimeout); void stopVoice; };
    }
    if (ev.kind === 'coin') {
      if (d.follow) { /* pièce d'une autre cible du même volley : le son est déjà joué */ }
      else if (d.all) { if (d.first) { const n = Math.min(12, ((d.group as unknown[] | undefined)?.length) ?? 1); for (let i = 0; i < n; i++) at(120 + i * 110, 'coin'); } } // volée : une pièce = un bruit
      else at(120, 'coin');
    }
    else if (ev.kind === 'clashRound') {
      const n = Math.max(((d.aHeads as unknown[]) ?? []).length, ((d.bHeads as unknown[]) ?? []).length);
      for (let i = 0; i < n; i++) at(CLASH_T0 + i * CLASH_GAP + 350, 'coin');
      if (d.loser) at(CLASH_T0 + n * CLASH_GAP + 500, 'duelwin');
    } else if (ev.kind === 'clash' && d.a && d.b) at(0, 'duel');
    else if (ev.kind === 'status' && d.status === 'sizzling_wound' && !d.next) at(0, 'sizzling');
    else if (ev.kind === 'win' && typeof d.winner === 'number') at(300, d.winner === battle.teamOf[me] ? 'win' : 'lose');
    else if (ev.kind === 'stagger' && !d.recover) at(0, 'stagger');
    return () => ts.forEach(clearTimeout);
  }, [rp?.i]); // eslint-disable-line react-hooks/exhaustive-deps
  // Message de l'Index : joué au début de la phase de choix, avant de lancer le tour
  const indexTurn = useRef(-1);
  useEffect(() => {
    if (rp || battle.winner !== null || indexTurn.current === battle.turn) return;
    indexTurn.current = battle.turn;
    if (battle.units.some((u) => u.alive && u.charId === 'yisang' && u.flags['prescriptTarget'])) playSfx('index');
    // Rodion : tour de Disposal (Reload) → son de recharge ; sinon début de tour classique
    if (battle.units.some((u) => u.alive && u.charId === 'rodion' && Number(u.flags['disposal'] ?? 0) > 0)) playSfx('reload');
    else if (battle.turn > 1) playSfx('startturn');
  }, [rp, battle.turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const [muted, setMutedState] = useState(isMuted());
  useEffect(() => { setMusic('battle'); }, []);
  const [previewUid, setPreviewUid] = useState<string | null>(null);
  const [chain, setChain] = useState<{ x: number; y: number; mx: number; my: number } | null>(null);
  useEffect(() => {
    if (!chain) return;
    const mv = (e: globalThis.DragEvent) => { if (e.clientX || e.clientY) setChain((c) => (c ? { ...c, mx: e.clientX, my: e.clientY } : c)); };
    const end = () => setChain(null);
    document.addEventListener('dragover', mv); document.addEventListener('dragend', end); document.addEventListener('drop', end);
    return () => { document.removeEventListener('dragover', mv); document.removeEventListener('dragend', end); document.removeEventListener('drop', end); };
  }, [chain !== null]);
  const [logOpen, setLogOpen] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  // Beaucoup d'unités (modes à 3-4 joueurs) : on réduit les colonnes pour que tout tienne dans le champ.
  const [hz, setHz] = useState(1);
  const nUnits = battle.units.length;
  useEffect(() => {
    const fit = () => { const w = fieldRef.current?.clientWidth ?? window.innerWidth; setHz(nUnits > 4 ? Math.max(0.36, Math.min(1, (w - 40) / (nUnits * 232))) : 1); };
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [nUnits]);
  const dieRefs = useRef<Record<string, HTMLElement | null>>({});
  const [arrows, setArrows] = useState<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
  const stepOnce = () => setRp((r) => (r && r.i < r.events.length ? stepReplay(r) : null));

  const shown0: BattleState = rp && core.prevBattle ? core.prevBattle : battle;
  // pendant le replay, le Shield suit les événements (gain, absorption) au lieu de l'état d'avant-tour
  const shown: BattleState = rp ? { ...shown0, units: shown0.units.map((u) => {
    const sh = rp.shield[u.uid] ?? 0;
    const st = { ...u.statuses };
    if (sh > 0) st['shield'] = { ...(st['shield'] ?? { count: 0 }), potency: sh } as (typeof st)[string]; else delete st['shield'];
    return { ...u, statuses: st };
  }) } : shown0;
  const upgradesOf = (u: Unit): SkillDef[] => (u.alive ? getChar(u.charId).skills.filter((k) => k.replaces && k.slot !== 'hidden' && (!k.available || k.available(u, shown)) && (!k.cost || (u.res[k.cost.res] ?? 0) >= k.cost.amount)) : []);
  const myTeam = battle.teamOf[me];
  const myUnits = shown.units.filter((u) => u.team === myTeam);
  const foes = shown.units.filter((u) => u.team !== myTeam);
  const live = battle.units; // état courant réel (pour la planification)
  const actors = live.filter((u) => u.owner === me && canAct(u));
  const committed = core.hasCommitted();

  // Auto-passe si aucune unité ne peut agir.
  useEffect(() => {
    if (!rp && core.phase === 'battle' && !core.hasCommitted() && battle.units.some((u) => u.owner === me && u.alive) && battle.units.filter((u) => u.owner === me && canAct(u)).length === 0) {
      core.submitActions([]);
      h.session.flush();
    }
  });

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [rp?.i, battle.turn]);

  const view = (u: Unit) => ({
    hp: rp ? rp.hp[u.uid] ?? u.hp : u.hp, sp: rp ? rp.sp[u.uid] ?? u.sp : u.sp, dead: rp ? !!rp.dead[u.uid] : !u.alive, stag: rp ? !!rp.stag[u.uid] : u.staggered,
  });

  const floatsFor = (uid: string) => {
    if (!rp) return [];
    const out: { key: string; text: string; cls: string }[] = [];
    for (let k = Math.max(0, rp.i - 4); k < rp.i; k++) {
      const e = rp.events[k];
      const d = e.data ?? {};
      if (d.uid !== uid) continue;
      if (e.kind === 'damage' && typeof d.amount === 'number' && d.amount > 0) out.push({ key: `${k}`, text: `-${d.amount}`, cls: d.crit ? 'crit' : 'dmg' });
      if (e.kind === 'heal' && typeof d.amount === 'number') out.push({ key: `${k}`, text: `+${d.amount}`, cls: 'heal' });
      if (e.kind === 'sanity' && typeof d.delta === 'number') out.push({ key: `${k}`, text: `${d.delta > 0 ? '+' : ''}${d.delta}`, cls: d.delta > 0 ? 'sp up' : 'sp dn' });
      if (e.kind === 'status') out.push({ key: `${k}`, text: String(e.text.split('reçoit ')[1] ?? '').replace(/\.$/, ''), cls: 'st' });
    }
    return out;
  };

  const roleOf = (uid: string): Role => {
    const f = rp?.focus;
    if (!f) return null;
    if (f.kind === 'clash') return f.a === uid || f.b === uid ? 'clash' : null;
    return f.a === uid ? 'attack' : f.b === uid ? 'target' : null;
  };
  const sel = selected ? live.find((u) => u.uid === selected) ?? null : null;
  const skills: SkillDef[] = useMemo(() => (sel && sel.owner === me && canAct(sel) ? getAvailableSkills(battle, sel) : []), [sel, battle, me]);
  const allSkills = sel ? getChar(sel.charId).skills.filter((s) => s.slot !== 'hidden') : [];
  // Intentions de MES unités (visibles seulement pour moi) : qui vise qui.
  const planning = !rp && !committed;
  const aimOf = (u: Unit): string | null => {
    if (!planning || u.owner !== me || !plan[u.uid]) return null;
    const sk = getChar(u.charId).skills.find((x) => x.id === plan[u.uid].skillId);
    const t = plan[u.uid].target ? live.find((x) => x.uid === plan[u.uid].target) : null;
    return sk ? `${sk.name.split(' — ')[0]}${t ? ' ➤ ' + getChar(t.charId).name : sk.target === 'all' ? ' ➤ tous les ennemis' : ''}` : null;
  };
  const incomingOf = (uid: string): string[] =>
    !planning ? [] : actors.filter((a) => plan[a.uid]?.target === uid).map((a) => getChar(a.charId).name);
  const pickSkill = (u: Unit, s: SkillDef) => {
    setPreview(s.id);
    const foesAlive = live.filter((x) => x.team !== myTeam && x.alive);
    const target = s.target === 'single' ? (plan[u.uid]?.target && foesAlive.some((f) => f.uid === plan[u.uid].target) ? plan[u.uid].target : foesAlive[0]?.uid ?? null) : null;
    setPlan((p) => ({ ...p, [u.uid]: { skillId: s.id, target } }));
  };
  const clickUnit = (u: Unit) => {
    const openInfo = () => setInfo(u.charId + '|' + u.uid);
    if (rp || committed) { openInfo(); return; }
    if (u.owner === me) { if (u.alive && canAct(u) && sel?.uid !== u.uid) setSelected(u.uid); else openInfo(); return; }
    if (u.team === myTeam) { openInfo(); return; }
    const waiting = sel && plan[sel.uid] && getChar(sel.charId).skills.find((s) => s.id === plan[sel.uid].skillId)?.target === 'single' && u.alive;
    if (waiting) setPlan((p) => ({ ...p, [sel.uid]: { ...p[sel.uid], target: u.uid } }));
    else openInfo();
  };
  const ready = actors.every((u) => plan[u.uid]);
  const submit = () => {
    const actions: Action[] = actors.map((u) => ({ unit: u.uid, skillId: plan[u.uid].skillId, target: plan[u.uid].target, ...(spellPlan[u.uid]?.length ? { spells: spellPlan[u.uid] } : {}) }));
    const e = core.submitActions(actions);
    setErr(e);
    h.session.flush();
  };

  const baseHist = (rp && core.prevBattle ? core.prevBattle.history : battle.history);
  const logLines = (rp ? baseHist.concat(rp.events.slice(0, rp.i)) : baseHist).filter((e) => detail || !DETAIL_KINDS.has(e.kind)).slice(-180);
  const _previewSkill = sel ? allSkills.find((s) => s.id === (preview ?? plan[sel.uid]?.skillId)) : null;
  const previewSkill2 = previewUid && preview ? (() => { const pu = live.find((x) => x.uid === previewUid); return pu ? getChar(pu.charId).skills.find((k) => k.id === preview) ?? null : null; })() : null;
  const planColorOf = (u: Unit): string | undefined => {
    const sk = plan[u.uid] ? getChar(u.charId).skills.find((k) => k.id === plan[u.uid].skillId) : null;
    return sk ? SIN_COLOR[sk.sin] : undefined;
  };
  const dropSkill = (a: Unit, sk: SkillDef, targetUid: string) => {
    setSelected(a.uid);
    setPreview(sk.id);
    setPlan((p) => ({ ...p, [a.uid]: { skillId: sk.id, target: sk.target === 'single' ? targetUid : null } }));
  };
  // Flèches de ciblage : du dé de Speed de mon unité vers le dé de sa cible
  useLayoutEffect(() => {
    const compute = () => {
      const f = fieldRef.current;
      if (!f || rp || committed) { setArrows([]); return; }
      const fb = f.getBoundingClientRect();
      const ctr = (uid: string) => { const el = dieRefs.current[uid]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left - fb.left + r.width / 2, y: r.top - fb.top + r.height / 2 }; };
      const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const a of actors) {
        const pl = plan[a.uid]; if (!pl) continue;
        const sk = getChar(a.charId).skills.find((k) => k.id === pl.skillId); if (!sk) continue;
        const from = ctr(a.uid); if (!from) continue;
        const tgts = sk.target === 'all' ? live.filter((x) => x.team !== myTeam && x.alive).map((x) => x.uid) : sk.target === 'single' && pl.target ? [pl.target] : [];
        for (const t of tgts) { const to = ctr(t); if (to) out.push({ x1: from.x, y1: from.y, x2: to.x - 16 * Math.sign(to.x - from.x), y2: to.y }); }
      }
      setArrows(out);
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [plan, rp, committed, battle.turn, live.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const skinMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [c, k] of Object.entries(core.mySkins)) m[`${me}:${c}`] = k;
    for (const [p, sk] of Object.entries(core.skinsOf)) for (const [c, k] of Object.entries(sk)) m[`${p}:${c}`] = k;
    return m;
  }, [core, me, battle.turn]);
  const marked = useMemo(() => new Set(battle.units.filter((u) => u.alive && u.charId === 'yisang' && typeof u.flags['prescriptTarget'] === 'string' && u.flags['prescriptTarget']).map((u) => String(u.flags['prescriptTarget']))), [battle]);
  return (
    <MyTeamCtx.Provider value={myTeam}><SkinCtx.Provider value={skinMap}><MarkedCtx.Provider value={marked}>
    <div className="battle">
      <div className="topbar">
        <b>TOUR {shown.turn}</b>
        <span className="muted small">{h.mode === 'training' ? 'Entraînement vs IA' : `Salon ${h.code} — ${h.peerPresent ? 'adversaire connecté' : 'adversaire déconnecté ⚠'}`}</span>
        <span className="grow" />
        <label className="chip" title="Afficher aussi les lancers de pièces, Speed, Sanity, statuts dans le journal"><input type="checkbox" checked={detail} onChange={(e) => setDetail(e.target.checked)} /> journal détaillé</label>
        <Volume className="in-bar" />
        <button className={`chip ${logOpen ? 'on' : ''}`} onClick={() => setLogOpen((v) => !v)}>📜 Journal</button>
        {rp && <button className={`chip ${paused ? 'on' : ''}`} onClick={() => setPaused((p) => !p)}>{paused ? '▶ Reprendre' : '⏸ Pause'}</button>}
        {rp && paused && <button className="chip" onClick={stepOnce}>⏭ Suivant</button>}
        {[1, 2, 4, 99].map((s) => <button key={s} className={`chip ${speed === s ? 'on' : ''}`} onClick={() => { setSpeed(s); setPaused(false); }}>{s === 99 ? 'Passer' : `×${s}`}</button>)}
        <button className="chip" onClick={() => { if (confirm('Abandonner la partie ?')) { core.forfeit(); h.session.flush(); } }}>Abandonner</button>
      </div>
      <div className={`hud-field ${rp ? 'replay' : ''} ${rp?.stage ? 'staging' : ''}`} ref={fieldRef} style={{ ...grade, ['--hz' as string]: hz }}>
        <div className={`hud-bg ${stageUrl ? 'has-stage' : ''}`} style={stageUrl ? { backgroundImage: `url(${stageUrl})` } : undefined} />
        <div className="hud-side l">
          {myUnits.map((u) => <FieldUnit key={u.uid} u={u} me={me} side="l" view={view(u)} selected={selected === u.uid} targetable={false} isTarget={false}
            acting={rp?.cur?.data?.uid === u.uid && rp.cur.kind === 'skill'} planColor={planColorOf(u)} plan={!rp && !committed && u.owner === me && u.alive && canAct(u) ? { skill: plan[u.uid] ? getChar(u.charId).skills.find((x) => x.id === plan[u.uid].skillId) ?? null : null } : undefined} upgraded={upgradesOf(u)} floats={floatsFor(u.uid)} shield={shieldOf(u)} hand={!rp && !committed && u.owner !== me && u.alive && canAct(u) ? u.hand : undefined} prescriptTarget={!!u.statuses['prescript_target']}
            dieRef={(el) => { dieRefs.current[u.uid] = el; }} onClick={() => clickUnit(live.find((x) => x.uid === u.uid) ?? u)} onInfo={() => setInfo(u.charId + '|' + u.uid)} />)}
        </div>
        <div className="hud-side r">
          {foes.map((u) => {
            const needT = !!sel && !rp && !committed && !!plan[sel.uid] && getChar(sel.charId).skills.find((s) => s.id === plan[sel.uid].skillId)?.target === 'single' && u.alive;
            const isT = !!(needT && sel && plan[sel.uid]?.target === u.uid);
            const dragOK = !rp && !committed && u.alive;
            return <FieldUnit key={u.uid} u={u} me={me} side="r" view={view(u)} selected={isT} targetable={needT || dragOK} aim={needT} isTarget={isT}
              acting={rp?.cur?.data?.uid === u.uid && rp.cur.kind === 'skill'} upgraded={upgradesOf(u)} floats={floatsFor(u.uid)} shield={shieldOf(u)} prescriptTarget={!!u.statuses['prescript_target']}
              dieRef={(el) => { dieRefs.current[u.uid] = el; }} onClick={() => clickUnit(live.find((x) => x.uid === u.uid) ?? u)} onInfo={() => setInfo(u.charId + '|' + u.uid)}
              onDropSkill={(e) => { const [au, sid] = e.dataTransfer.getData('text/plain').split('|'); const a = live.find((x) => x.uid === au); const sk = a && getChar(a.charId).skills.find((x) => x.id === sid); if (a && sk && dragOK) { dropSkill(a, sk, u.uid); } }} />;
          })}
        </div>
        {!rp && arrows.length > 0 && (
          <svg className="hud-arrows" width="100%" height="100%">
            <defs><marker id="arrowhead" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#ffd24d" /></marker></defs>
            {arrows.map((a, i) => <path key={i} d={`M${a.x1} ${a.y1} Q${(a.x1 + a.x2) / 2} ${Math.min(a.y1, a.y2) - 70} ${a.x2} ${a.y2}`} fill="none" stroke="#ffd24d" strokeWidth="4" strokeLinecap="round" markerEnd="url(#arrowhead)" />)}
          </svg>
        )}
        {rp && <div className="hud-stage"><HpCtx.Provider value={rp.hp}><SpeedCtx.Provider value={speed >= 8 ? 8 : speed}><Stage ev={rp.stage} battle={shown} me={me} /></SpeedCtx.Provider></HpCtx.Provider></div>}
        {logOpen && <div className="hud-log log" ref={logRef}>{logLines.map((e, i) => <div key={i} className={`ll ${e.kind}`}>{e.text}</div>)}</div>}
      </div>
      <div className="hud-bottom">
        {myUnits.filter((u) => u.owner === me).map((u) => {
          const lu = live.find((x) => x.uid === u.uid) ?? u;
          const can = !rp && !committed && lu.alive && canAct(lu);
          const av = can ? getAvailableSkills(battle, lu) : [];
          const list = getChar(lu.charId).skills.filter((s) => s.slot !== 'hidden' && av.some((x) => x.id === s.id));
          const atk = list.filter((s) => s.kind !== 'evade');
          const dfnAll = list.filter((s) => s.kind === 'evade');
          const grp = dfnAll.filter((s) => s.pickGroup);
          const dfn = dfnAll.filter((s) => !s.pickGroup);
          const gdef = grp.length ? getChar(lu.charId).pickGroups?.[grp[0].pickGroup!] : undefined;
          const gAll = getChar(lu.charId).skills.filter((s) => s.pickGroup && s.pickGroup === grp[0]?.pickGroup);
          const pk = plan[lu.uid]?.skillId;
          const gPicked = grp.find((s) => s.id === pk);
          const icon = (s: SkillDef) => (
            <button key={s.id} className={`sk-btn ${pk === s.id ? 'picked' : ''}`} draggable={can} title={s.name}
              onDragStart={(e) => { e.dataTransfer.setData('text/plain', `${lu.uid}|${s.id}`); const gh = document.createElement('canvas'); gh.width = gh.height = 1; e.dataTransfer.setDragImage(gh, 0, 0); const rc = (e.currentTarget.querySelector('.sk-icon') ?? e.currentTarget).getBoundingClientRect(); setChain({ x: rc.left + rc.width / 2, y: rc.top + rc.height / 2, mx: e.clientX, my: e.clientY }); setSelected(lu.uid); pickSkill(lu, s); }}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setPreview(s.id); setPreviewUid(lu.uid); } }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPreviewUid(null); }}
              onClick={() => { setSelected(lu.uid); setPreviewUid(null); pickSkill(lu, s); }}>
              <SkillIcon sk={s} picked={pk === s.id} />
              <span className="sk-name">{lu.charId === 'yisang' && ['s1', 's2', 's3'].includes(s.slot) && <img className="idx-mini" src={asset('ui/index.png')} alt="" />}{s.name.split(' — ')[0]}</span>
            </button>
          );
          return (
            <div key={u.uid} className={`hud-panel ${selected === u.uid ? 'sel' : ''} ${can ? '' : 'off'}`} onClick={() => can && setSelected(u.uid)} style={{ ['--accent' as string]: getChar(u.charId).color }}>
              <div className="hp-title">{getChar(u.charId).name.toUpperCase()} <small>{getChar(u.charId).title}</small>{!lu.alive ? ' ☠' : lu.staggered ? ' — STAGGER' : ''}
                {getChar(lu.charId).spells && Number(lu.flags['card1'] ?? 0) > 0 && <span className={`chain-prev cc-${['', 'quick', 'arts', 'buster'][Number(lu.flags['card1'])]}`} title="Dernière carte jouée : la prochaine forme un combo avec elle">Chain : {['', 'Quick', 'Arts', 'Buster'][Number(lu.flags['card1'])]} →</span>}
                {can && lu.hand.length > 0 && <span className="hand">{lu.hand.map((x, i) => <b key={i} className={`tier t-${x}`}>{x.toUpperCase()}</b>)}</span>}</div>
              {can ? (
                <div className="sk-row">
                  {atk.map(icon)}
                  {dfn.length > 0 && <i className="sk-sep" />}
                  {dfn.map(icon)}
                  {gdef && (() => {
                    const rep: SkillDef = { ...grp[0], id: gdef.iconId, name: gPicked ? gPicked.name : gdef.name, description: gdef.description };
                    return (
                      <button key="grp" className={`sk-btn ${gPicked ? 'picked' : ''}`} title={gdef.name}
                        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setPreview(gPicked ? gPicked.id : grp[0].id); setPreviewUid(lu.uid); } }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPreviewUid(null); }}
                        onClick={() => { setSelected(lu.uid); setPreviewUid(null); setArmorMenu(lu.uid); }}>
                        <SkillIcon sk={rep} picked={!!gPicked} />
                        <span className="sk-name">{gPicked ? gPicked.name.replace('Requip : ', '↻ ') : gdef.name}</span>
                      </button>
                    );
                  })()}
                  {(() => {
                    const sd = getChar(lu.charId);
                    if (!sd.spells?.length || !sd.spellButton) return null;
                    const chosen = spellPlan[lu.uid] ?? [];
                    const rep: SkillDef = { ...atk[0], id: sd.spellButton.iconId, slot: 'hidden', card: undefined, name: sd.spellButton.name, description: sd.spellButton.description, coins: [] };
                    return (
                      <button key="spells" className={`sk-btn ${chosen.length ? 'picked' : ''}`} title={sd.spellButton.name}
                        onClick={() => { setSelected(lu.uid); setPreviewUid(null); setSpellMenu(lu.uid); }}>
                        <SkillIcon sk={rep} picked={chosen.length > 0} count={false} />
                        <span className="sk-name">{chosen.length ? `✦ ${sd.spellButton.name} (${chosen.length})` : sd.spellButton.name}</span>
                      </button>
                    );
                  })()}
                  {(() => {
                    const ps = pk ? getChar(lu.charId).skills.find((k) => k.id === pk) : null;
                    if (!ps?.allyChoice) return null;
                    const allies = live.filter((x) => x.team === myTeam && x.alive && x.uid !== lu.uid);
                    if (!allies.length) return null;
                    const onAlly = allies.some((x) => x.uid === plan[lu.uid]?.target);
                    const foe = live.find((x) => x.team !== myTeam && x.alive);
                    return (
                      <span className="ally-toggle">
                        <button className={`chip ${!onAlly ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); setPlan((p) => ({ ...p, [lu.uid]: { skillId: pk!, target: foe?.uid ?? null } })); }}>⚔ Clash (clique un ennemi)</button>
                        <button className={`chip ${onAlly ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); setPlan((p) => ({ ...p, [lu.uid]: { skillId: pk!, target: allies[0].uid } })); }}>🛡 Viser l’allié</button>
                      </span>
                    );
                  })()}
                </div>
              ) : <div className="muted small sk-off">{rp ? 'Résolution…' : committed ? 'Verrouillé' : lu.alive ? 'Ne peut pas agir' : 'K.O.'}</div>}
            </div>
          );
        })}
        <div className="hud-turn">
          <div className="turn-lab">TOUR {shown.turn}</div>
          {rp ? <div className="muted small">Résolution du tour…<br />« Passer » pour accélérer</div>
            : core.phase === 'over' ? null
            : committed ? <div className="waiting small">✔ Verrouillé.<br />{core.opponentCommitted() ? 'Résolution…' : core.n > 2 ? `En attente de ${core.waitingFor().map((p) => 'J' + (p + 1)).join(', ')}…` : 'En attente de l’adversaire…'}</div>
            : (
              <>
                <button className="btn ready-btn" disabled={!ready} onClick={submit}>PRÊT</button>
                <div className="hint">{ready ? 'Valide ton tour.' : 'Choisis une compétence par personnage : glisse-la sur un ennemi (ou clique-la puis clique l’ennemi). Les défenses n’ont pas de cible.'}</div>
                {err && <div className="error">{err}</div>}
              </>
            )}
        </div>
        {previewUid && previewSkill2 && <div className="hud-detail"><SkillDetail sk={previewSkill2} sp={live.find((x) => x.uid === previewUid)?.sp} /></div>}
      </div>
      {armorMenu && (() => {
        const mu = live.find((x) => x.uid === armorMenu);
        if (!mu) return null;
        const mdef = getChar(mu.charId);
        const mav = getAvailableSkills(battle, mu);
        const members = mdef.skills.filter((s) => s.pickGroup);
        const g = mdef.pickGroups?.[members[0]?.pickGroup ?? ''];
        return (
          <div className="pick-overlay" onClick={() => setArmorMenu(null)}>
            <div className="pick-menu" onClick={(e) => e.stopPropagation()}>
              <div className="pick-title">{g?.name ?? 'Choix'} <small>Choisis l’armure du prochain tour</small><button className="pick-x" onClick={() => setArmorMenu(null)}>✕</button></div>
              <div className="pick-grid">
                {members.map((s) => {
                  const k = Number(s.id.replace(/\D+/g, ''));
                  const ok = mav.some((x) => x.id === s.id);
                  const fake = { ...mu, flags: { ...mu.flags, armor: k } } as Unit;
                  const url = spriteUrl(mu.charId, 'idle', fake, null, 'def');
                  return (
                    <button key={s.id} className={`pick-card ${plan[mu.uid]?.skillId === s.id ? 'picked' : ''}`} disabled={!ok}
                      onClick={() => { pickSkill(mu, s); setArmorMenu(null); }}>
                      {url && <img src={url} alt="" draggable={false} />}
                      <b>{s.name.replace('Requip : ', '')}</b>
                      <small>{ok ? s.conditionText?.replace(/^Armure : /, '') : 'Armure actuelle'}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
      {spellMenu && (() => {
        const mu = live.find((x) => x.uid === spellMenu);
        if (!mu) return null;
        const md = getChar(mu.charId);
        const chosen = spellPlan[mu.uid] ?? [];
        return (
          <div className="pick-overlay" onClick={() => setSpellMenu(null)}>
            <div className="pick-menu" onClick={(e) => e.stopPropagation()}>
              <div className="pick-title">{md.spellButton?.name ?? 'Spells'} <small>Active les sorts de ce tour (gratuits, avec recharge)</small><button className="pick-x" onClick={() => setSpellMenu(null)}>✕</button></div>
              <div className="pick-grid">
                {(md.spells ?? []).map((sp) => {
                  const cd = Number(mu.flags['cd_' + sp.id] ?? 0);
                  const on = chosen.includes(sp.id);
                  const locked = !!sp.available && !sp.available(mu);
                  return (
                    <button key={sp.id} className={`pick-card ${on ? 'picked' : ''}`} disabled={cd > 0 || locked}
                      onClick={() => setSpellPlan((p) => ({ ...p, [mu.uid]: on ? chosen.filter((x) => x !== sp.id) : [...chosen, sp.id] }))}>
                      <b>{sp.name}</b>
                      <small>{cd > 0 ? `Recharge : ${cd} tour${cd > 1 ? 's' : ''}` : locked ? 'Indisponible pour le moment' : on ? '✔ Activé ce tour' : 'Prêt'}</small>
                      <small>{sp.description}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
      {chain && (() => {
        const dx = chain.mx - chain.x, dy = chain.my - chain.y; const len = Math.hypot(dx, dy);
        if (len < 12) return null;
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
        const TIP = 58;
        return <div className="drag-chain" style={{ left: chain.x, top: chain.y, height: len, transform: `translateX(-50%) rotate(${ang}deg)` }}>
          <img className="dc-body" src={asset('ui/chain.png')} alt="" draggable={false} style={{ height: Math.max(0, len - TIP * 0.5) }} />
          <img className="dc-tip" src={asset('ui/chain-tip.png')} alt="" draggable={false} style={{ top: len - TIP }} />
        </div>;
      })()}
      {info && (() => { const [cid, uid] = info.split('|'); return <CharModal def={getChar(cid)} unit={uid ? live.find((x) => x.uid === uid) : undefined} onClose={() => setInfo(null)} />; })()}
      {core.phase === 'over' && !rp && <ResultScreen h={h} />}
    </div>
    </MarkedCtx.Provider></SkinCtx.Provider></MyTeamCtx.Provider>
  );
}

function ResultScreen({ h }: { h: Handle }) {
  const { core, me } = h;
  const b = core.battle!;
  const iWon = core.forfeited !== null ? core.forfeited !== me : b.winner === b.teamOf[me];
  const draw = core.forfeited === null && b.winner === 'draw';
  return (
    <div className="modal-back result">
      <div className="modal result-box">
        <h1 className={draw ? '' : iWon ? 'win' : 'lose'}>{draw ? 'ÉGALITÉ' : iWon ? 'VICTOIRE' : 'DÉFAITE'}</h1>
        {core.forfeited !== null && <p className="muted">{core.forfeited === me ? 'Tu as abandonné.' : 'L’adversaire a abandonné.'}</p>}
        <table className="stats"><thead><tr><th>Personnage</th><th>Dégâts</th><th>Subis</th><th>Clashs ±</th></tr></thead>
          <tbody>{b.units.map((u) => <tr key={u.uid} className={u.team === b.teamOf[me] ? 'mine' : 'enemy'}><td>{u.owner === me ? '▶ ' : `J${u.owner + 1} · `}{getChar(u.charId).name} {u.alive ? '' : '☠'}</td><td>{u.stats.dealt}</td><td>{u.stats.taken}</td><td>{u.stats.clashWon}/{u.stats.clashLost}</td></tr>)}</tbody></table>
        <p className="muted small">Partie jouée en {b.turn} tours. Les deux clients ont vérifié le même état final (hash identique).</p>
        <button className="btn big" onClick={() => location.reload()}>Retour au menu</button>
      </div>
    </div>
  );
}
export { resLabel };
