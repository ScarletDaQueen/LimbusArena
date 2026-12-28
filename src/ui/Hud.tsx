import { useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { CountBadge, Portrait, asset } from './sprites';
import { SIN_COLOR, statusList } from './format';
import { StatusChip } from './StatusIcon';
import { getChar } from '../engine';
import type { SkillDef, Unit } from '../engine';

// =====================================================================
//  HUD façon Limbus : icônes de compétences, unités sur le champ de bataille
// =====================================================================

/** URL d'icône de compétence ; ?v change quand l'illustration est remplacée (contourne le cache navigateur / service worker). */
const skillIcon = (id: string) => asset(`skills/${id}.webp`) + (/^(uryu|jos)_/.test(id) ? '?v=2' : /^(sim|ere)_/.test(id) ? '?v=3' : '');

/** Glyphes génériques (utilisés tant qu'aucune image de compétence n'est fournie dans public/skills/<id>.webp). */
function Glyph({ sk }: { sk: SkillDef }) {
  const c = '#fff';
  if (sk.kind === 'evade') {
    return <path d="M50 14 L82 26 V50 C82 68 68 80 50 88 C32 80 18 68 18 50 V26 Z" fill="none" stroke={c} strokeWidth="6" strokeLinejoin="round" />;
  }
  if (sk.damageType === 'pierce') {
    return <g stroke={c} strokeWidth="6" strokeLinecap="round" fill="none"><path d="M24 76 L74 26" /><path d="M56 24 H76 V44" /><path d="M20 80 L30 70" /></g>;
  }
  if (sk.damageType === 'blunt') {
    return <g fill="none" stroke={c} strokeWidth="6" strokeLinejoin="round"><path d="M30 44 H62 V72 H30 Z" /><path d="M36 44 V30 H68 V58 H62" /></g>;
  }
  return <g stroke={c} strokeWidth="6" strokeLinecap="round" fill="none"><path d="M22 76 L76 22" /><path d="M32 82 L84 30" opacity=".6" /><path d="M14 66 L66 14" opacity=".6" /></g>;
}

const SLOT_LABEL: Record<string, string> = { s1: 'I', s2: 'II', s3: 'III', def: 'DEF', ex: 'EX' };

const TIER: Record<string, number> = { s1: 1, s2: 2, s3: 3, ex: 3 };

/** Contenu du dé de vitesse quand une compétence est choisie : son image (ou son glyphe) directement dedans. */
function DieSkill({ sk }: { sk: SkillDef }) {
  const [bad, setBad] = useState(false);
  return bad
    ? <svg viewBox="0 0 100 100" className="die-sk"><Glyph sk={sk} /></svg>
    : <img className="die-sk" src={skillIcon(sk.id)} alt={sk.name} title={sk.name} draggable={false} onError={() => setBad(true)} />;
}

export function SkillIcon({ sk, size = 62, picked, locked, count = true }: { sk: SkillDef; size?: number; picked?: boolean; locked?: boolean; count?: boolean }) {
  const [bad, setBad] = useState(false);
  const [tries, setTries] = useState(0);
  const color = SIN_COLOR[sk.sin];
  const frame = sk.slot === 'def' || sk.kind === 'evade' ? 'def' : `${sk.sin}${TIER[sk.slot] ?? 1}`;
  return (
    <div className={`sk-icon ${picked ? 'picked' : ''} ${locked ? 'locked' : ''}`} style={{ ['--c' as string]: color, width: size, height: size }}>
      <div className="sk-inner">
        {!bad && <img key={tries} src={skillIcon(sk.id) + (tries ? `${/\?/.test(skillIcon(sk.id)) ? '&' : '?'}r=${tries}` : '')} alt="" draggable={false} onError={() => { if (tries < 2) setTimeout(() => setTries((n) => n + 1), 600); else setBad(true); }} />}
        {bad && <svg viewBox="0 0 100 100"><Glyph sk={sk} /></svg>}
      </div>
      <img className="sk-frame" src={asset(`ui/frames/${frame}.png`)} alt="" draggable={false} />
      {count && sk.coins.length > 0 && <CountBadge n={sk.coins.length} className="sk-count" />}
      {sk.card && <span className={`sk-card cc-${sk.card}`} title={`Carte ${sk.card}`}>{sk.card === 'quick' ? 'Q' : sk.card === 'arts' ? 'A' : 'B'}</span>}
      {sk.slot !== 'hidden' && <span className="sk-slot">{SLOT_LABEL[sk.slot] ?? sk.slot.toUpperCase()}</span>}
    </div>
  );
}

export interface FieldUnitProps {
  u: Unit; me: number; side: 'l' | 'r';
  view: { hp: number; sp: number; dead: boolean; stag: boolean };
  selected: boolean; targetable: boolean; aim?: boolean; isTarget: boolean; acting: boolean;
  planColor?: string; upgraded?: SkillDef[]; floats: { key: string; text: string; cls: string }[];
  shield: number; prescriptTarget: boolean; plan?: { skill: SkillDef | null };
  /** Cartes en main d'une unité qui n'est pas à moi : on voit quels niveaux (S1/S2/S3) elle peut jouer, pas ce qu'elle choisit. */
  hand?: string[];
  dieRef: (el: HTMLElement | null) => void;
  onClick: () => void; onInfo: () => void;
  onDropSkill?: (e: DragEvent) => void;
  children?: ReactNode;
}

export function FieldUnit(p: FieldUnitProps) {
  const { u, view, side } = p;
  const d = getChar(u.charId);
  const hpPct = Math.max(0, (view.hp / u.maxHp) * 100);
  const sts = statusList(u);
  const mine = p.side === 'l';
  const [over, setOver] = useState(false);
  return (
    <div
      className={`hud-unit ${side} ${mine ? 'mine' : 'enemy'} ${view.dead ? 'dead' : ''} ${view.stag ? 'stagger' : ''} ${p.selected ? 'selected' : ''} ${p.targetable ? 'targetable' : ''} ${p.isTarget ? 'is-target' : ''} ${p.acting ? 'acting' : ''} ${over ? 'drop-over' : ''}`}
      style={{ ['--accent' as string]: d.color }}
      onClick={p.onClick}
      onDragOver={p.onDropSkill && p.targetable ? (e) => { e.preventDefault(); setOver(true); } : undefined}
      onDragLeave={() => setOver(false)}
      onDrop={p.onDropSkill ? (e) => { setOver(false); p.onDropSkill?.(e); } : undefined}
    >
      <div className="floats">{p.floats.map((f) => <span key={f.key} className={`float ${f.cls}`}>{f.cls.startsWith('sp ') && <img src={asset(f.cls.includes('up') ? 'ui/sp_up.png' : 'ui/sp_down.png')} alt="" draggable={false} />}{f.text}</span>)}</div>
      <div className="die-row">
        <div className="die" ref={p.dieRef} style={{ ['--dc' as string]: p.planColor ?? (mine ? '#caa84a' : '#8e5bd6') }} title={`Speed ${u.speed}`}>
          {p.plan && !p.plan.skill
          ? <img className="die-empty" src={asset('ui/empty.png')} alt="Aucune compétence choisie" title="Aucune compétence choisie" draggable={false} />
          : <div className="die-in">{p.plan?.skill ? <DieSkill sk={p.plan.skill} /> : <Portrait def={d} unit={u} size="sm" bare className="die-face" />}</div>}
        </div>
          <b className="die-spd"><img src={asset('ui/speed.png')} alt="Speed" draggable={false} />{u.speed}</b>
      </div>
      {(p.aim || p.isTarget) && <div className="aim-tag">{p.isTarget ? '🎯 CIBLE' : 'CLIQUE POUR CIBLER'}</div>}
      <div className="sprite-wrap">
        {p.prescriptTarget && <img className="idx-badge" src={asset('ui/index.png')} alt="Prescript" title="Cible du Prescript de Yi Sang ce tour" draggable={false} />}
        {p.shield > 0 && <div className="hud-shield" title="Shield"><b>🛡 {p.shield}</b></div>}
        <Portrait def={d} unit={u} pose={p.acting ? 'attack' : 'idle'} flip={p.side === 'r'} size="xl" bare className="hud-sprite" />
        <div className="hud-shadow" />
      </div>
      <div className="hud-bars">
        <div className="hp-pill" title="Barre blanche = seuil de Stagger : en dessous, l'unité est sonnée.">
          <i style={{ width: `${hpPct}%` }} />
          {p.shield > 0 && <em className="shield-seg" style={{ width: `${Math.min(100, (p.shield / u.maxHp) * 100)}%` }} />}
          {d.staggerThresholds.map((t, k) => (u.staggerBroken.includes(k) ? null : <b key={k} className="thr" style={{ left: `${Math.min(100, t + u.thresholdBonus)}%` }} title={`Seuil de Stagger : ${t + u.thresholdBonus} % PV`} />))}
          <span>{view.hp}/{u.maxHp} HP</span>
        </div>
        <div className={`sp-box ${view.sp < 0 ? 'neg' : ''}`} title="Sanity"><img src={asset('ui/sanity.png')} alt="" draggable={false} />{view.sp}</div>
        <button className="hud-info" onClick={(e) => { e.stopPropagation(); p.onInfo(); }} title="Stats, résistances et compétences">ⓘ</button>
      </div>
      <div className="hud-name">{d.name}{u.flags['super'] ? ' ✦SUPER' : ''}</div>
      {p.hand && p.hand.length > 0 && <div className="hud-hand" title="Niveaux de compétences en main ce tour (on ne voit pas laquelle sera jouée)">{p.hand.map((x, i) => <b key={i} className={`tier t-${x}`}>{x.toUpperCase()}</b>)}</div>}
      {d.resources.length > 0 && (
        <div className="hud-res">
          {d.resources.map((r) => {
            const v = u.res[r.key] ?? 0;
            if (r.unbounded) return <div key={r.key} className="gauge" title={`${r.label} — ${r.desc}`}><span>{r.label} <b>{v}</b></span><div className="mini"><i style={{ width: `${(v / (v + 150)) * 100}%`, background: r.color }} /></div></div>;
            return r.max <= 9
              ? <div key={r.key} className={`gauge pips${r.bullets ? ' bullets' : ''}`} title={`${r.label} — ${r.desc}`}><span>{r.counter ? `${r.label} ${v}/${r.max}` : r.label}</span>{Array.from({ length: r.max }, (_, i) => <em key={i} className={i < v ? 'on' : ''} style={i < v ? { background: r.color } : undefined} />)}</div>
              : <div key={r.key} className="gauge" title={`${r.label} — ${r.desc}`}><span>{r.label} {v}{r.suffix ?? ''}/{r.max}{r.suffix ?? ''}</span><div className="mini"><i style={{ width: `${(v / r.max) * 100}%`, background: r.color }} /></div></div>;
          })}
        </div>
      )}
      <div className="hud-status">
        {view.stag && <span className="badge debuff">STAGGER</span>}
        {u.invulnerable && <span className="badge buff">INVULNÉRABLE</span>}
        {sts.map((s) => <StatusChip key={s.id + s.next} s={s} />)}
      </div>
      {p.upgraded && p.upgraded.length > 0 && !view.dead && (
        <div className="upgraded-line" title="Version améliorée de la S3 : disponible ce tour">
          {p.upgraded.map((k) => <span key={k.id} className="upg" style={{ borderColor: SIN_COLOR[k.sin] }} title={k.description}>★ {k.slot.toUpperCase()} améliorée : <b>{k.name.split(' — ')[0]}</b> · {k.coins.length}×</span>)}
        </div>
      )}
      {p.children}
    </div>
  );
}
