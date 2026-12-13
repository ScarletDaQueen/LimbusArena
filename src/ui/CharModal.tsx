import { SINS, DAMAGE_TYPES, getChar } from '../engine';
import type { CharacterDef, SkillDef, Unit } from '../engine';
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

export function CharModal({ def, unit, onClose }: { def: CharacterDef; unit?: Unit; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ ['--accent' as string]: def.color }}>
        <button className="close" onClick={onClose}>✕</button>
        <div className="modal-head">
          <div className="portrait big" style={{ background: `linear-gradient(135deg, ${def.color}, #111)` }}>{def.name[0]}</div>
          <div>
            <h2>{def.name}</h2>
            <p className="muted">{def.title} — {def.franchise}</p>
            <p className="muted small">{def.official ? 'Identité officielle Limbus Company' : 'Création originale'} · source : {def.source.startsWith('http') ? <a href={def.source} target="_blank" rel="noreferrer">Prydwen</a> : def.source}</p>
          </div>
        </div>
        <p>{def.description}</p>
        <div className="stat-grid">
          <div><span>PV</span><b>{unit ? `${unit.hp}/${unit.maxHp}` : def.hp}</b></div>
          <div><span>Speed</span><b>{def.speed[0]}–{def.speed[1]}</b></div>
          <div><span>Défense</span><b>{def.defense}</b></div>
          <div><span>Offense</span><b>{def.offense}</b></div>
          <div><span>Stagger</span><b>{def.staggerThresholds.length ? def.staggerThresholds.map((t) => `${t}%`).join(' / ') : '—'}</b></div>
          {unit && <div><span>Sanity</span><b>{unit.sp}</b></div>}
        </div>
        <h3>Résistances</h3>
        <div className="res-row">
          {DAMAGE_TYPES.map((t) => { const r = resLabel(def.res[t]); return <span key={t} className={`res ${r.cls}`}>{DMG_FR[t]} : {r.label}</span>; })}
        </div>
        <div className="res-row">
          {SINS.map((s) => { const r = resLabel(def.sinRes[s]); return <span key={s} className={`res ${r.cls}`} style={{ borderColor: SIN_COLOR[s] }}>{SIN_FR[s]} : {r.label}</span>; })}
        </div>
        {unit && statusList(unit).length > 0 && (<><h3>Statuts actifs</h3><div className="status-row">{statusList(unit).map((s) => <span key={s.id + s.next} className={`badge ${s.kind}`} title={s.desc}>{s.name} {s.text}{s.next ? ' ⏭' : ''}</span>)}</div></>)}
        {def.resources.length > 0 && (<><h3>Jauges uniques</h3>{def.resources.map((r) => <p key={r.key} className="small"><b style={{ color: r.color }}>{r.label}</b> (max {r.max}){unit ? ` — actuel : ${unit.res[r.key] ?? 0}` : ''} — {r.desc}</p>)}</>)}
        <h3>Passifs</h3>
        {def.passives.map((p) => <p key={p.id} className="small"><b>{p.name}</b> — {p.description}</p>)}
        <h3>Compétences</h3>
        {def.skills.filter((s) => s.slot !== 'hidden').map((s) => <SkillDetail key={s.id} sk={s} sp={unit?.sp} />)}
        {def.notes && def.notes.length > 0 && (<><h3>Notes d’adaptation</h3><ul className="small">{def.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></>)}
        {def.statuses && def.statuses.length > 0 && (<><h3>Statuts uniques</h3>{def.statuses.map((s) => <p key={s.id} className="small"><b>{s.name}</b> — {s.desc}</p>)}</>)}
      </div>
    </div>
  );
}

export const defById = getChar;
