import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { SKINS, skinSkillKey } from '../data/skins';
import type { SkinClip } from '../data/skins';
import { SKILLFX } from '../data/skillfx';
import { aurasOf } from '../data/auras';
import type { SkillFx } from '../data/skillfx';
import type { CharacterDef, Unit } from '../engine/types';
import { getChar } from '../engine';

// =====================================================================
//  SPRITES & VISUELS — fichiers dans /public/sprites/<perso>/<pose>.png
//  Un personnage sans entrée ici (ou sans fichier) retombe sur un portrait à initiale.
//  Pour ajouter un sprite : déposer le PNG dans public/sprites/<id>/ puis le déclarer dans SPRITES.
// =====================================================================
const BASE = import.meta.env.BASE_URL;
export const asset = (p: string) => `${BASE}${p}`.replace(/\/{2,}/g, '/');

/** Poses disponibles par personnage (nom du fichier sans .png). */
export const SPRITES: Record<string, string[]> = {
  sonic: ['idle.gif', 'attack.gif', 'special.gif', 'super_idle.gif', 'super_attack.gif', 'super_special.gif'],
  goku: ['v4_idle.webp', 'v4_ssj_idle.webp', 'v4_s12.webp', 'v4_kame.webp', 'v4_ssj_s1.webp', 'v4_ssj_s2.webp', 'v4_transform.webp'],
  megumin: ['v2_idle'],
  ragna: ['idle', 'attack', 'special', 'hit', 'v2_idle.webp', 'v2_hurt.webp', 'v2_def.webp', 'v2_s1.webp', 'v2_s2.webp', 'v2_s3.webp', 'v2_ex.webp'],
  outis: ['idle.gif', 'seal1.gif', 'seal2.gif', 'laev.gif'],
  honglu: ['idle.gif'],
  zani: ['idle.gif'],
  tooru: ['idle.png'],
  tooruh: ['idle.png'],
  wou: ['idle.png'],
  wutooru: ['p1.png', 'p2.png', 'p3.png'],
  ryoshu: ['idle.gif'],
  rodion: ['idle.gif'],
  yisang: ['idle.gif', 'sizzling.gif'],
  surtr: ['idle.gif'],
  ironmouse: ['idle.gif'],
  gilgamesh: ['idle.webp', 'hurt.webp', 's1.webp', 's2.webp', 's3.webp', 'ex.webp', 'def.webp'],
  yuno: ['idle.webp', 'mid.webp', 'hurt.webp', 's1.webp', 's2.webp', 's22.webp', 's3.webp', 'ex.webp', 'def.webp'],
  kiwi: ['school_idle.webp', 'school_hurt.webp', 'school_def.webp', 'school_order.webp', 'idle.webp', 's1.webp', 's2.webp', 's3.webp', 'ex.webp', 'def.webp', 'hurt.webp'],
  simon: ['d2_def.webp','d2_def_a.webp','d2_ex.webp','d2_hurt.webp','d2_hurt_a.webp','d2_idle.webp','d2_idle_a.webp','d2_s1.webp','d2_s2.webp','d2_s3.webp','g2_def.webp','g2_def_a.webp','g2_ex.webp','g2_hurt.webp','g2_hurt_a.webp','g2_idle.webp','g2_idle_a.webp','g2_s1.webp','g2_s2.webp','g2_s3.webp','h2_idle.webp','h2_idle_a.webp','h_def.webp','h_def_a.webp','h_ex.webp','h_hurt.webp','h_hurt_a.webp','h_s1.webp','h_s2.webp','h_s3.webp','u2_def.webp','u2_def_a.webp','u2_ex.webp','u2_ex_a.webp','u2_hurt.webp','u2_hurt_a.webp','u2_idle.webp','u2_idle_a.webp','u2_s1.webp','u2_s1_a.webp','u2_s2.webp','u2_s2_a.webp','u2_s3.webp','u2_s3_a.webp'],
  jeannealter: ['j_atk_a.webp','j_idle_a.webp'],
  jeannedarc: ['j_atk_a.webp','j_idle_a.webp'],
  erza: ['a0_atk_a.webp','a0_hurt_a.webp','a0_idle_a.webp','a10_atk_a.webp','a10_hurt_a.webp','a10_idle_a.webp','a1_atk_a.webp','a1_hurt_a.webp','a1_idle_a.webp','a2_atk_a.webp','a2_hurt_a.webp','a2_idle_a.webp','a3_atk_a.webp','a3_hurt_a.webp','a3_idle_a.webp','a4_atk_a.webp','a4_hurt_a.webp','a4_idle_a.webp','a5_atk_a.webp','a5_hurt_a.webp','a5_idle_a.webp','a6_atk_a.webp','a6_hurt_a.webp','a6_idle_a.webp','a7_atk_a.webp','a7_hurt_a.webp','a7_idle_a.webp','a8_atk_a.webp','a8_hurt_a.webp','a8_idle_a.webp','a9_atk_a.webp','a9_hurt_a.webp','a9_idle_a.webp'],
  mahito: ['m_idle.webp','m_hurt.webp','m_def.webp','m_s1.webp','m_s1v.webp','m_s2.webp','m_s22.webp','m_s3.webp','m_s33.webp','m_s3v.webp','m_iso.webp','m_ex.webp','m_ex2.webp'],
  natsu: ['idle.webp', 'hurt.webp', 's1.webp', 's2.webp', 's3.webp', 'ex.webp', 'def.webp'],
  josuke: ['t_idle2.webp','t_rage.webp','t_hurt.webp','t_def.webp','t_s1.webp','t_s2.webp','t_s22.webp','t_s3.webp','t_s33.webp','t_ex.webp'],
  uryu: ['t_idle.webp','t_idle_b.webp','t_hurt.webp','t_hurt_b.webp','t_def.webp','t_def_b.webp','t_s1.webp','t_s1_b.webp','t_s1v.webp','t_s2.webp','t_s2_b.webp','t_s22.webp','t_s3.webp','t_s33.webp','t_vol.webp','t_ex.webp','t_ex_b.webp','t_letzt.webp'],
  miku: ['idle.gif'],
  teto: ['idle.webp', 'mad_idle.webp', 'attack.webp', 'attack2.webp', 'attack3.webp', 'defense.webp', 'special.webp'],
  roland: ['idle.webp', 'mook.webp', 'slash.webp', 'pierce.webp', 'rangal.webp', 'rangaEND.webp', 'blunt.webp', 'zelkoval.webp', 'wheels.webp', 'atelier1.webp', 'atelierEND.webp', 'durandalSTRONG.webp', 'guard.webp'],
  subaru: ['idle', 'attack', 'defense', 'shamak', 'hand', 'beatrice_idle', 'beatrice_attack', 'beatrice_cast'],
};

export type Pose = 'idle' | 'attack' | 'defense' | 'special' | 'hurt';
/** Skins actifs : clé « propriétaire:persoId » → clé de skin (cosmétique uniquement). */
export const SkinCtx = createContext<Record<string, string>>({});

/** Choisit le fichier de sprite selon l'état de l'unité (forme, ressources) et la compétence utilisée. */
export function spriteUrl(charId: string, pose: Pose, u?: Unit | null, skillId?: string | null, slot?: string): string | null {
  const have = SPRITES[charId];
  if (!have) return null;
  // Un fichier peut être déclaré « pose.gif » (animé) ; sinon « pose » = pose.png.
  const pick = (...names: string[]) => { for (const n of names) { const hit = have.find((h) => h === n || h.replace(/\.[a-z]+$/, '') === n); if (hit) return hit; } return null; };
  let f: string | null = null;
  const ssj = !!u && ((u.statuses['super_saiyan']?.count ?? 0) > 0 || (u.statuses['super_saiyan']?.potency ?? 0) > 0);
  switch (charId) {
    case 'goku':
      if (pose !== 'attack' && pose !== 'special') f = pick(ssj ? 'v4_ssj_idle' : 'v4_idle');
      else if (ssj) f = slot === 's2' || slot === 's3' ? pick('v4_ssj_s2') : pick('v4_ssj_s1');
      else f = slot === 'ex' ? pick('v4_kame') : pick('v4_s12');
      break;
    case 'megumin':
      f = pick('v2_idle');
      break;
    case 'gilgamesh':
      // Gate of Babylon : il reste en pose normale pour la lancer.
      if (pose === 'idle' || skillId === 'gil_gate') f = pick('idle');
      else if (pose === 'hurt') f = pick('hurt', 'idle');
      else if (pose === 'defense' || slot === 'def' || skillId === 'gil_enkidu') f = pick('def');
      else f = slot === 'ex' ? pick('ex') : slot === 's2' ? pick('s2') : slot === 's3' ? pick('s3') : pick('s1');
      break;
    case 'wutooru': {
      const r = u ? u.hp / Math.max(1, u.maxHp) : 1;
      f = pick(r > 2 / 3 ? 'p1' : r > 1 / 3 ? 'p2' : 'p3');
      break;
    }
    case 'kiwi': {
      const uni = !!u?.flags['uniform'];
      if (!uni) f = pose === 'hurt' ? pick('school_hurt') : pose === 'defense' ? pick('school_def') : pose === 'idle' ? pick('school_idle') : pick('school_order');
      else if (pose === 'idle') f = pick('idle');
      else if (pose === 'hurt') f = pick('hurt', 'idle');
      else if (pose === 'defense' || slot === 'def') f = pick('def');
      else f = slot === 'ex' ? pick('ex') : slot === 's3' ? pick('s3') : slot === 's2' ? pick('s2') : pick('s1');
      break;
    }
    case 'josuke': {
      const rage = !!u && Number(u.flags['rage'] ?? 0) >= 2;
      if (pose === 'idle') f = rage ? pick('t_rage', 't_idle2') : pick('t_idle2');
      else if (pose === 'hurt') f = pick('t_hurt', 't_idle2');
      else if (pose === 'defense' || slot === 'def') f = pick('t_def');
      else if (slot === 'ex') f = pick('t_ex');
      else if (skillId === 'jos_s33') f = pick('t_s33');
      else if (skillId === 'jos_s22') f = pick('t_s22');
      else if (slot === 's3') f = pick('t_s3');
      else if (slot === 's2') f = pick('t_s2');
      else f = pick('t_s1');
      break;
    }
    case 'uryu': {
      const b = !!u && (Number(u.flags['bv'] ?? 0) > 0 || Number(u.flags['vol'] ?? 0) > 0);
      const bs = (x: string) => (b ? pick(x + '_b', x) : pick(x));
      if (pose === 'idle') f = bs('t_idle');
      else if (pose === 'hurt') f = bs('t_hurt');
      else if (pose === 'defense' || slot === 'def') f = bs('t_def');
      else if (skillId === 'uryu_ex') f = pick('t_vol');
      else if (skillId === 'uryu_ex2') f = bs('t_ex');
      else if (skillId === 'uryu_letzt') f = pick('t_letzt');
      else if (skillId === 'uryu_s33') f = pick('t_s33');
      else if (skillId === 'uryu_s22') f = pick('t_s22');
      else if (skillId === 'uryu_s3') f = pick('t_s3');
      else if (skillId === 'uryu_s2') f = bs('t_s2');
      else if (skillId === 'uryu_s1v') f = pick('t_s1v');
      else f = bs('t_s1');
      break;
    }
    case 'jeannedarc':
    case 'jeannealter': {
      const k = pose === 'idle' || pose === 'hurt' || pose === 'defense' || slot === 'def' ? 'idle' : 'atk'; // pas d'animation « touché » spéciale : elle reste en attente
      f = pick(`j_${k}_a`, 'j_idle_a');
      break;
    }
    case 'erza': {
      const a = `a${Math.max(0, Math.min(10, Number(u?.flags?.['armor'] ?? 0)))}`;
      const k = pose === 'idle' ? 'idle' : pose === 'hurt' ? 'hurt' : pose === 'defense' || slot === 'def' ? 'idle' : 'atk';
      f = pick(`${a}_${k}_a`, `${a}_idle_a`, 'a0_idle_a');
      break;
    }
    case 'simon': {
      const fl = u?.flags ?? {};
      const form = Number(fl['tt'] ?? 0) > 0 ? 'u2' : Number(fl['digger'] ?? 0) > 0 ? 'd2' : Number(fl['gl'] ?? 0) > 0 ? 'g2' : 'h';
      const k = pose === 'idle' ? 'idle' : pose === 'hurt' ? 'hurt' : pose === 'defense' || slot === 'def' ? 'def'
        : slot === 'ex' ? 'ex' : slot === 's3' ? 's3' : slot === 's2' ? 's2' : 's1';
      f = pick(`${form}_${k}_a`, `${form}_${k}`, `${form}_idle_a`, `${form}_idle`, 'h2_idle_a');
      if (form === 'h' && k === 'idle') f = pick('h2_idle_a', 'h2_idle');
      break;
    }
    case 'mahito':
      if (pose === 'idle') f = pick('m_idle');
      else if (pose === 'hurt') f = pick('m_hurt', 'm_idle');
      else if (pose === 'defense' || slot === 'def') f = pick('m_def');
      else if (skillId === 'mah_ex2') f = pick('m_idle');
      else if (slot === 'ex') f = pick('m_ex');
      else if (skillId === 'mah_iso') f = pick('m_iso');
      else if (skillId === 'mah_s3v') f = pick('m_s3v');
      else if (skillId === 'mah_s33') f = pick('m_s33');
      else if (skillId === 'mah_s1v') f = pick('m_s1v');
      else if (skillId === 'mah_s22') f = pick('m_s22');
      else if (slot === 's3') f = pick('m_s3');
      else if (slot === 's2') f = pick('m_s2');
      else f = pick('m_s1');
      break;
    case 'natsu':
      if (pose === 'idle') f = pick('idle');
      else if (pose === 'hurt') f = pick('hurt', 'idle');
      else if (pose === 'defense' || slot === 'def') f = pick('def');
      else f = slot === 'ex' ? pick('ex') : slot === 's3' ? pick('s3') : slot === 's2' ? pick('s2') : pick('s1');
      break;
    case 'yuno': {
      const lowHp = !!u && u.hp < u.maxHp * 0.5;
      if (pose === 'idle') f = lowHp ? pick('mid', 'idle') : pick('idle');
      else if (pose === 'hurt') f = pick('hurt', 'idle');
      else if (pose === 'defense' || slot === 'def') f = pick('def');
      else f = slot === 'ex' ? pick('ex') : skillId === 'yuno_s22' ? pick('s22') : slot === 's2' ? pick('s2') : slot === 's3' ? pick('s3') : pick('s1');
      break;
    }
    case 'subaru':
      if (pose === 'idle') f = u && (u.res['mana'] ?? 0) >= 2 ? pick('beatrice_idle', 'idle') : pick('idle');
      else if (pose === 'defense') f = pick('defense');
      else if (skillId === 'subaru_hand') f = pick('hand');
      else if (skillId === 'subaru_shamak') f = pick('shamak');
      else if (skillId === 'subaru_minya') f = pick('beatrice_attack');
      else f = pick('attack');
      break;
    case 'sonic':
      if (u?.flags['super']) f = pose === 'idle' ? pick('super_idle', 'idle') : slot === 's3' || slot === 'ex' ? pick('super_special', 'super_attack') : pick('super_attack');
      else f = pose === 'idle' ? pick('idle') : slot === 's3' ? pick('special', 'attack') : pick('attack');
      break;
    case 'teto':
      if (pose === 'idle') f = u && u.maxHp > 0 && u.hp / u.maxHp < 0.5 ? pick('mad_idle', 'idle') : pick('idle');
      else if (pose === 'defense') f = pick('defense');
      else f = slot === 'ex' ? pick('special', 'attack') : slot === 's2' ? pick('attack2', 'attack') : slot === 's3' ? pick('attack3', 'attack') : pick('attack');
      break;
    case 'ragna':
      if (pose === 'idle') f = pick('v2_idle');
      else if (pose === 'hurt') f = pick('v2_hurt', 'v2_idle');
      else if (pose === 'defense' || slot === 'def') f = pick('v2_def');
      else f = slot === 'ex' ? pick('v2_ex') : slot === 's3' ? pick('v2_s3') : slot === 's2' ? pick('v2_s2') : pick('v2_s1');
      break;
    case 'outis': {
      const sl = Number(u?.flags['seal'] ?? 0);
      f = pick(sl >= 3 ? 'laev' : sl === 2 ? 'seal2' : sl === 1 ? 'seal1' : 'idle', 'idle');
      break;
    }
    case 'roland': {
      if (pose === 'idle' && !skillId) { f = pick('idle'); break; }
      // Pose selon l'arme (rl_<arme>_s<n>, rl_follow_<arme>) ou la compétence spéciale.
      const m = /^rl_(?:follow_)?(mook|allas|wheel|atelier)(?:_s(\d))?$/.exec(skillId ?? '');
      const n = m?.[2] ?? '1';
      if (skillId === 'rl_furioso') f = pick('durandalSTRONG');
      else if (skillId === 'rl_parry' || pose === 'defense') f = pick('guard');
      else if (m?.[1] === 'mook') f = pick(n === '1' ? 'mook' : n === '2' ? 'slash' : 'rangaEND');
      else if (m?.[1] === 'allas') f = pick(n === '3' ? 'rangal' : 'pierce');
      else if (m?.[1] === 'wheel') f = pick(n === '1' ? 'blunt' : n === '2' ? 'zelkoval' : 'wheels');
      else if (m?.[1] === 'atelier') f = pick(n === '3' ? 'atelierEND' : 'atelier1');
      else f = pick(pose === 'idle' ? 'idle' : 'slash');
      if (!f) f = pick('idle');
      break;
    }
    case 'yisang':
      f = u?.statuses['sizzling_wound'] ? pick('sizzling', 'idle') : pick('idle');
      break;
    default:
      f = pick(pose === 'idle' ? 'idle' : pose);
      if (!f) f = pick('idle');
  }
  return f ? asset(`sprites/${charId}/${f.includes('.') ? f : f + '.png'}`) + (charId === 'natsu' ? '?v=2' : charId === 'erza' ? '?v=3' : '') : null;
}

/** Portrait : sprite si disponible, sinon initiale colorée. */
/** Unités désignées par une Prescript (fleur de l'Index) : fourni par l'écran de combat. */
export const MarkedCtx = createContext<ReadonlySet<string>>(new Set());
const fxStyled = new Set<string>();
/** Injecte (une fois) les keyframes d'une animation de compétence : une image de la planche par étape. */
function ensureFx(id: string, fx: SkillFx): void {
  if (fxStyled.has(id) || typeof document === 'undefined') return;
  fxStyled.add(id);
  const total = fx.delays.reduce((a, b) => a + b, 0);
  let t = 0; const kf: string[] = [];
  fx.delays.forEach((d, i) => {
    const x = fx.cols > 1 ? ((i % fx.cols) / (fx.cols - 1)) * 100 : 0, y = fx.rows > 1 ? (Math.floor(i / fx.cols) / (fx.rows - 1)) * 100 : 0;
    kf.push(`${((t / total) * 100).toFixed(3)}%{background-position:${x}% ${y}%}`); t += d;
  });
  kf.push(`100%{background-position:${((fx.delays.length - 1) % fx.cols) / Math.max(1, fx.cols - 1) * 100}% ${Math.floor((fx.delays.length - 1) / fx.cols) / Math.max(1, fx.rows - 1) * 100}%}`);
  const el = document.createElement('style'); el.textContent = `@keyframes fx-${id}{${kf.join('')}}`; document.head.appendChild(el);
}
export function SkillFxView({ id, ms, flip }: { id: string; ms: number; flip?: boolean }) {
  const fx = SKILLFX[id]; if (!fx) return null;
  ensureFx(id, fx);
  return (
    <div className="skill-fx" style={{
      width: `${fx.scale}%`, aspectRatio: `${fx.w} / ${fx.h}`, left: `${50 - fx.cx * fx.scale}%`,
      backgroundImage: `url(${asset(fx.sheet)})`, backgroundSize: `${fx.cols * 100}% ${fx.rows * 100}%`,
      animation: `fx-${id} ${Math.max(300, ms)}ms steps(1,end) forwards`,
      transform: flip ? 'scaleX(-1)' : undefined, transformOrigin: `${fx.cx * 100}% 100%`,
    }} />
  );
}

/** Clips dessinés vers la GAUCHE (le reste regarde à droite) : on inverse leur miroir pour qu'ils visent toujours l'adversaire. */
const FACES_LEFT = ['gilgamesh/s2.webp', 'jeannedarc/', 'tooru/', 'wou/'];
export function Portrait({ def, unit, pose = 'idle', skillId, slot, flip, size = 'md', className = '', bare, fx }: {
  def: CharacterDef; unit?: Unit | null; pose?: Pose; skillId?: string | null; slot?: string; flip?: boolean; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string; bare?: boolean; fx?: { id: string; ms: number } | null;
}) {
  const skins = useContext(SkinCtx);
  const skinKey = unit ? skins[`${unit.owner}:${def.id}`] : undefined;
  const skin = skinKey ? SKINS[skinKey] : undefined;
  const url = skin ? null : spriteUrl(def.id, pose === 'hurt' ? 'idle' : pose, unit, skillId, slot);
  const marked = useContext(MarkedCtx);
  const auras = aurasOf(unit, marked);
  const lum = (() => { const h = def.color.replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; })();
  const base = lum < 0.25 ? '#6a6a7a' : def.color; // fond plus clair pour les sprites sombres (Roland)
  const style = { background: `linear-gradient(135deg, ${base}aa, #0c0c0f)` };
  return (
    <div data-char={def.id} className={`portrait p-${size} ${url || skin ? 'has-sprite' : ''} ${bare && (url || skin) ? 'bare' : ''} ${skin ? 'has-skin' : ''} ${fx ? 'has-fx' : ''} ${auras.length ? 'has-aura' : ''} ${className}`} style={style}>
      {auras.filter((a) => a.layer === 'back').map((a) => <img key={a.id} className={`aura back a-${a.id}`} src={asset(a.file)} alt="" draggable={false} />)}
      {skin ? <SkinView set={skin} charId={def.id} pose={pose} skillId={skillId} flip={flip} burn={!!unit?.statuses['sizzling_wound']} /> : fx && SKILLFX[fx.id] ? <SkillFxView id={fx.id} ms={fx.ms} flip={flip} /> : url ? <img src={url} alt={def.name} className={!!flip !== FACES_LEFT.some((k) => url.includes(k)) ? 'flip' : ''} draggable={false} /> : def.name[0]}
      {auras.filter((a) => a.layer === 'front').map((a) => <img key={a.id} className={`aura front a-${a.id}`} src={asset(a.file)} alt="" draggable={false} />)}
    </div>
  );
}

/** Joue l'animation du skin selon la pose ; les compétences à plusieurs parties s'enchaînent. */
function SkinView({ set, charId, pose, skillId, flip, burn }: { set: (typeof SKINS)[string]; charId: string; pose: Pose; skillId?: string | null; flip?: boolean; burn?: boolean }) {
  const sk = skillId ? getSkill(charId, skillId) : undefined;
  let parts: SkinClip[] = [burn && set.idleBurn ? set.idleBurn : set.idle];
  if (pose === 'attack') { const k = skinSkillKey(set, charId, sk); if (k && set.skills[k]) parts = set.skills[k]; }
  else if (pose === 'hurt') parts = [set.damaged];
  else if (pose === 'defense') parts = [sk?.kind === 'evade' ? set.evade : set.guard];
  const sig = parts.map((c) => c.f).join('|');
  // Attaque (hors clash) : l'animation ne démarre qu'une fois l'attaquant arrivé au contact de sa cible.
  const ref = useRef<HTMLImageElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    setGo(false);
    const lunge = pose === 'attack' && !!ref.current?.closest('.fgt.strike');
    if (!lunge) { setGo(true); return; }
    const t = setTimeout(() => setGo(true), 800);
    return () => clearTimeout(t);
  }, [sig, pose]);
  if (!go) parts = [set.idle];
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (parts.length < 2) return;
    let k = 0; let t: ReturnType<typeof setTimeout>;
    const next = () => { if (k >= parts.length - 1) return; t = setTimeout(() => { k++; setI(k); next(); }, parts[k].ms); };
    next();
    return () => clearTimeout(t);
  }, [sig, go]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = parts[Math.min(i, parts.length - 1)];
  const f = !!flip !== (!!set.rev && pose === 'idle'); // « rev » : seule l'attente regarde à gauche (hors combat)
  const kk = set.k * (c.sc ?? 1);
  const ax = f ? 1 - c.cx : c.cx; // point d'ancrage = position du perso au début de l'animation
  return <img ref={ref} key={`${sig}${go}${i}`} className={`skin-img${set.pixel ? ' px' : ''}`} src={asset(c.f)} alt="" draggable={false}
    style={{ ['--cs' as string]: set.cs ?? 1, height: `calc(var(--su,1) * var(--cs,1) * ${Math.round(c.h * kk)}px)`, width: 'auto', bottom: `calc(var(--su,1) * var(--cs,1) * ${-Math.round((1 - c.fy) * c.h * kk)}px)`, transform: `translateX(-${(ax * 100).toFixed(1)}%)${f ? ' scaleX(-1)' : ''}` }} />;
}
function getSkill(charId: string, id: string) { return getChar(charId).skills.find((x) => x.id === id); }

/** Pièce : Head = or, Tails = bronze, Unbreakable = rouge (les deux faces). */
export function coinImg(face: 'heads' | 'tails' | 'unbreakable'): string { return asset(`coins/${face}.png`); }

/** Badge romain du nombre de pièces (1 à 10). */
export function CountBadge({ n, className = '' }: { n: number; className?: string }) {
  if (n >= 1 && n <= 10) return <img className={`count-badge ${className}`} src={asset(`coins/count${n}.png`)} alt={String(n)} title={`${n} pièce(s)`} />;
  return <span className={`count-badge txt ${className}`}>{n}</span>;
}
