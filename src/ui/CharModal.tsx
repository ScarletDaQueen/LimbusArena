import { useState } from 'react';
import { SINS, DAMAGE_TYPES, getChar } from '../engine';
import { SkillIcon } from './Hud';
import { Portrait } from './sprites';
import { RoleChips } from './RoleChips';
import type { CharacterDef, SkillDef, Unit } from '../engine';
import { hasStatusIcon } from './StatusIcon';
import { asset } from './sprites';

/** Illustrations affichées à la place du sprite dans la fiche d'un personnage (public/art/<id>.webp). */
const HAS_ART = new Set(['erza', 'jeannealter', 'jeannedarc', 'sonic', 'rodion', 'yisang', 'honglu', 'outis', 'ryoshu', 'megumin', 'subaru', 'goku', 'surtr', 'roland', 'ragna', 'teto', 'miku', 'ironmouse', 'gilgamesh', 'yuno', 'kiwi', 'natsu', 'uryu', 'josuke', 'mahito', 'simon', 'zani', 'tooru', 'tooruh', 'wou', 'wutooru']);
/** Cadrage (object-position) pour les illustrations non carrées. */
const ART_POS: Record<string, string> = { teto: '50% 45%', natsu: '40% 12%', gilgamesh: '50% 30%', rodion: '50% 25%', josuke: '50% 25%', uryu: '50% 30%', mahito: '50% 35%', simon: '50% 25%', erza: '50% 30%', jeannealter: '50% 35%', jeannedarc: '50% 30%' };
import { DMG_FR, SIN_COLOR, SIN_FR, headPct, resLabel, statusList } from './format';

export function SkillDetail({ sk, sp }: { sk: SkillDef; sp?: number }) {
  const hp = headPct(sp ?? 0);
  return (
    <div className="skill-detail">
      <div className="sd-head">
        <span className="sin-dot" style={{ background: SIN_COLOR[sk.sin] }} />
        <b>{sk.name}</b>
        <span className="muted"> {SIN_FR[sk.sin]} · {sk.kind === 'evade' ? 'Esquive' : DMG_FR[sk.damageType]}</span>
      </div>
      <div className="sd-stats">
        <span>Base Power <b>{sk.basePower}</b></span>
        <span>Coin Power <b>{sk.coinPower >= 0 ? '+' : ''}{sk.coinPower}</b></span>
        <span>Pièces <b>{sk.coins.length}</b></span>
        <span>Head <b>{hp}%</b></span>
        <span>Cible <b>{sk.target === 'single' ? 'Une cible' : sk.target === 'all' ? 'Tous les ennemis' : 'Soi-même'}</b></span>
        {sk.unclashable && <span className="tag">Unclashable</span>}
        {sk.cost && <span className="tag cost">Coût : {sk.cost.amount} {sk.cost.res}</span>}
      </div>
      <p className="sd-desc">{sk.description}</p>
      {sk.conditionText && <p className="sd-cond">Condition : {sk.conditionText}</p>}
      <div className="coin-chips">
        {sk.coins.map((c, i) => (
          <div key={i} className={`coin-chip ${c.unbreakable ? 'unbreakable' : ''}`} title={`${c.headText ?? ''} ${c.tailsText ?? ''}`}>
            <b>{i + 1}</b>
            <span>{(c.power ?? sk.coinPower) >= 0 ? '+' : ''}{c.power ?? sk.coinPower}</span>
            {c.unbreakable && <em>Unbreakable</em>}
            {c.headText && <small>Head : {c.headText}</small>}
            {c.tailsText && <small className="tails">Tails : {c.tailsText}</small>}
          </div>
        ))}
      </div>
    </div>
  );
}

const FLAG_EFFECTS: { flag: string; name: string; desc: string; kind: string }[] = [
  { flag: 'overheat', name: 'Overheat', desc: "L'Eye of Precognition est éteint : +3 Offense, −3 Defense, plus de Precognition.", kind: 'debuff' },
  { flag: 'super', name: 'Super', desc: 'Forme transformée active (stats et compétences améliorées).', kind: 'buff' },
  { flag: 'disgrace', name: 'Shin - Disgrace', desc: 'État de disgrâce : bonus de Haste et de dégâts.', kind: 'buff' },
];

/** Fiche de personnage façon Limbus : stats, résistances, buffs/debuffs, compétences et passifs dépliables. */
export function CharModal({ def, unit, onClose }: { def: CharacterDef; unit?: Unit; onClose: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));
  const sts = unit ? statusList(unit) : [];
  const flagFx = unit ? FLAG_EFFECTS.filter((f) => unit.flags[f.flag]) : [];
  const shield = Math.max(0, Math.round(unit?.statuses['shield']?.potency ?? 0));
  const maxHp = unit?.maxHp ?? def.hp;
  const nextThr = unit ? def.staggerThresholds.filter((_, k) => !unit.staggerBroken.includes(k)).map((t) => t + unit.thresholdBonus)[0] : def.staggerThresholds[0];
  const staggerAt = nextThr !== undefined ? Math.floor((maxHp * nextThr) / 100) : null;
  const skills = def.skills.filter((s) => s.slot !== 'hidden');
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="im" onClick={(e) => e.stopPropagation()} style={{ ['--accent' as string]: def.color }}>
        <button className="im-close" onClick={onClose}>✕</button>
        <div className="im-head">
          {HAS_ART.has(def.id)
            ? <div className="im-art" style={{ ['--pos' as string]: ART_POS[def.id] ?? '50% 30%' }}><img src={asset(`art/${def.id}.webp?v=3`)} alt={def.name} draggable={false} /></div>
            : <Portrait def={def} unit={unit} size="xl" className="im-portrait" />}
          <div className="im-id">
            <h2>{def.title}</h2>
            <div className="im-sub">{def.name} · {def.franchise}{unit ? ` · ${unit.owner === 0 ? 'J1' : 'J2'}` : ''}</div>
            <RoleChips id={def.id} />
            <div className="im-stats">
              <div><span>HP</span><b>{unit ? `${unit.hp} / ${unit.maxHp}` : def.hp}</b></div>
              <div><span>Sanity</span><b>{unit ? unit.sp : 0}</b></div>
              <div><span>Shield</span><b>{shield}</b></div>
              <div><span>Speed</span><b>{unit ? unit.speed : `${def.speed[0]}–${def.speed[1]}`}</b></div>
              <div><span>Defense Lv</span><b>{def.defense}</b></div>
              <div><span>Stagger at</span><b>{staggerAt !== null ? `${staggerAt} HP` : '—'}</b></div>
            </div>
          </div>
        </div>
        <h3 className="im-h">Résistances</h3>
        <div className="im-res">
          {DAMAGE_TYPES.map((t) => { const r = resLabel((unit && def.resFor ? def.resFor(unit) : def.res)[t]); return <div key={t} className={`im-r ${r.cls}`}><span>{DMG_FR[t]}</span><b>{r.label}</b></div>; })}
        </div>
        <div className="res-row">
          {SINS.map((s) => { const r = resLabel(def.sinRes[s]); return <span key={s} className={`res ${r.cls}`} style={{ borderColor: SIN_COLOR[s] }}>{SIN_FR[s]} : {r.label}</span>; })}
        </div>
        <div className="im-cols">
          <div className="im-col">
            <h3 className="im-h">Buffs &amp; debuffs</h3>
            {sts.length === 0 && flagFx.length === 0 && <p className="muted small">Aucun buff ni debuff.</p>}
            {flagFx.map((f) => <div key={f.flag} className={`im-st ${f.kind}`}><b>{f.name}</b><small>{f.desc}</small></div>)}
            {sts.map((s) => <div key={s.id + s.next} className={`im-st ${s.kind}`}><b>{hasStatusIcon(s.id) && <img className="im-st-ico" src={asset(`status/${s.id}.webp`)} alt="" draggable={false} />}{s.name} <em>{s.text}{s.next ? ' · prochain tour' : ''}</em></b><small>{s.desc}</small></div>)}
            {def.resources.length > 0 && (<>
              <h3 className="im-h">Jauges uniques</h3>
              {def.resources.map((r) => <div key={r.key} className="im-st"><b style={{ color: r.color }}>{r.label} <em>{unit ? `${unit.res[r.key] ?? 0}/${r.max}` : `max ${r.max}`}</em></b><small>{r.desc}</small></div>)}
            </>)}
            {def.statuses && def.statuses.length > 0 && (<>
              <h3 className="im-h">Statuts uniques</h3>
              {def.statuses.map((s) => <div key={s.id} className="im-st"><b>{s.name}</b><small>{s.desc}</small></div>)}
            </>)}
          </div>
          <div className="im-col">
            <h3 className="im-h">Compétences</h3>
            {skills.map((s) => (
              <div key={s.id} className={`im-row ${open === s.id ? 'open' : ''}`}>
                <button className="im-rowbtn" onClick={() => toggle(s.id)}>
                  <SkillIcon sk={s} size={46} count={false} />
                  <span className="im-rt"><b>{s.name}</b>
                    <small>{s.kind === 'evade' ? 'ESQUIVE' : DMG_FR[s.damageType].toUpperCase()} · {s.coins.length} PIÈCE{s.coins.length > 1 ? 'S' : ''} · {s.basePower} {s.coinPower >= 0 ? '+' : ''}{s.coinPower}{s.replaces ? ' · AMÉLIORÉE' : ''}</small></span>
                  <span className="im-chev">{open === s.id ? '⌄' : '›'}</span>
                </button>
                {open === s.id && <SkillDetail sk={s} sp={unit?.sp} />}
              </div>
            ))}
            <h3 className="im-h">Passifs</h3>
            {def.passives.map((p) => (
              <div key={p.id} className={`im-row ${open === 'p:' + p.id ? 'open' : ''}`}>
                <button className="im-rowbtn" onClick={() => toggle('p:' + p.id)}>
                  {p.icon ? <img className="im-pico img" src={asset(`passives/${p.icon}`)} alt="" draggable={false} /> : <span className="im-pico">P</span>}
                  <span className="im-rt"><b>{p.name}</b><small>PASSIF</small></span>
                  <span className="im-chev">{open === 'p:' + p.id ? '⌄' : '›'}</span>
                </button>
                {open === 'p:' + p.id && <div className="skill-detail"><p className="sd-desc">{p.description}</p></div>}
              </div>
            ))}
            {def.notes && def.notes.length > 0 && (<>
              <h3 className="im-h">Notes d’adaptation</h3>
              <ul className="small">{def.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </>)}
          </div>
        </div>
        <p className="muted small im-foot">{def.official ? 'Identité officielle Limbus Company' : 'Création originale'} · {def.source.startsWith('http') ? <a href={def.source} target="_blank" rel="noreferrer">Prydwen</a> : def.source}</p>
      </div>
    </div>
  );
}

export const defById = getChar;
