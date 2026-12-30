import { CONFIG, headChance } from './config';
import { nextRand, randInt as rInt } from './rng';
import { getChar, getStatusDef } from './registry';
import type {
  Action, BattleEvent, BattleState, CharacterDef, CoinRuntime, Ctx, EventKind, Sin, SkillDef,
  SkillRuntime, StatusInstance, Unit,
} from './types';

// =====================================================================
//  COEUR DU COMBAT : contexte de hooks, statuts, dégâts, pièces, clash.
//  Toutes les fonctions MUTENT l'état fourni ; resolveTurn clone avant.
// =====================================================================

type CtxExtra = Partial<Pick<Ctx, 'target' | 'attacker' | 'sk' | 'coin' | 'head' | 'crit' | 'amount' | 'attacking'>>;

export const defOf = (u: Unit): CharacterDef => getChar(u.charId);
export const unitById = (s: BattleState, uid: string): Unit => {
  const u = s.units.find((x) => x.uid === uid);
  if (!u) throw new Error(`Unité inconnue ${uid}`);
  return u;
};
export const enemiesOf = (s: BattleState, u: Unit): Unit[] => s.units.filter((x) => x.team !== u.team && x.alive);
export const alliesOf = (s: BattleState, u: Unit): Unit[] => s.units.filter((x) => x.team === u.team && x.alive);

export function pushEvent(s: BattleState, kind: EventKind, text: string, data?: Record<string, unknown>): void {
  const e: BattleEvent = { kind, text, data };
  s.events.push(e);
  s.history.push(e);
}

const clampSp = (v: number) => Math.max(CONFIG.SP_MIN, Math.min(CONFIG.SP_MAX, v));
const nameOf = (u: Unit) => defOf(u).name;

// ---------------------------------------------------------------------
//  Statuts
// ---------------------------------------------------------------------
function statusExpired(id: string, st: StatusInstance): boolean {
  const d = getStatusDef(id);
  if (!d) return st.potency <= 0 && st.count <= 0;
  if (d.usesCount && st.count <= 0) return true;
  if (!d.usesCount && d.usesPotency && st.potency <= 0) return true;
  return false;
}

export function addStatusRaw(
  s: BattleState, u: Unit, id: string, potency: number, count = 0,
  opts: { next?: boolean; set?: boolean; capPotency?: number; capCount?: number; silent?: boolean } = {},
): void {
  if (!u.alive && !opts.next) return;
  const d = getStatusDef(id);
  if ((potency > 0 || count > 0) && !opts.set && defOf(u).immune?.includes(id)) {
    if (!opts.silent) pushEvent(s, 'info', `${nameOf(u)} est immunisé : ${d?.name ?? id}.`, { uid: u.uid });
    return;
  }
  const target = opts.next ? u.pending : u.statuses;
  const cur = target[id] ?? { potency: 0, count: 0 };
  let p = opts.set ? potency : cur.potency + potency;
  let c = opts.set ? count : cur.count + count;
  const capP = opts.capPotency ?? d?.maxPotency;
  const capC = opts.capCount ?? d?.maxCount;
  if (capP !== undefined) p = Math.min(p, capP);
  if (capC !== undefined) c = Math.min(c, capC);
  // La Potency d'un statut à Potency seule vaut son maximum utile ; un statut à Count ne tombe pas sous 0.
  p = Math.max(0, p);
  c = Math.max(0, c);
  if (d && d.usesCount && !d.usesPotency && count === 0 && !opts.set) c = cur.count + potency; // statut « Count seul »
  const inst = { potency: p, count: c };
  if (!opts.next && statusExpired(id, inst)) {
    delete target[id];
    return;
  }
  target[id] = inst;
  if (!opts.silent && (potency > 0 || count > 0)) {
    pushEvent(s, 'status', `${nameOf(u)} ${opts.next ? '(prochain tour) ' : ''}reçoit ${d?.name ?? id} ${fmtStatus(d?.usesPotency ?? true, d?.usesCount ?? false, potency, count)}.`, {
      uid: u.uid, status: id, potency, count, next: !!opts.next,
    });
  }
}

function fmtStatus(usesPotency: boolean, usesCount: boolean, p: number, c: number): string {
  const parts: string[] = [];
  if (usesPotency && p) parts.push(`${p}`);
  if (usesCount && c) parts.push(`/${c}`);
  if (!usesPotency && !usesCount && p) parts.push(`${p}`);
  return parts.join('');
}

export function removeStatusRaw(s: BattleState, u: Unit, id: string, potency = 0, count = 0): void {
  const st = u.statuses[id];
  if (!st) return;
  st.potency = Math.max(0, st.potency - potency);
  st.count = Math.max(0, st.count - count);
  if (statusExpired(id, st)) delete u.statuses[id];
  void s;
}

// ---------------------------------------------------------------------
//  Stagger / mort
// ---------------------------------------------------------------------
export function checkStagger(s: BattleState, u: Unit): void {
  if (!u.alive || u.staggered) return;
  const d = defOf(u);
  const pct = (u.hp / u.maxHp) * 100;
  for (let i = 0; i < d.staggerThresholds.length; i++) {
    if (u.staggerBroken.includes(i)) continue;
    if (pct <= d.staggerThresholds[i] + u.thresholdBonus) {
      u.staggerBroken.push(i);
      doStagger(s, u);
      return;
    }
  }
}

/** Seuil atteint par une attaque « noStagger » : pas de Stagger tout de suite, mais « Stagger Count Down » (Stagger au prochain tour). */
function delayStagger(s: BattleState, u: Unit): void {
  if (!u.alive || u.staggered || u.statuses['stagger_countdown']) return;
  const d = defOf(u);
  const pct = (u.hp / u.maxHp) * 100;
  for (let i = 0; i < d.staggerThresholds.length; i++) {
    if (u.staggerBroken.includes(i)) continue;
    if (pct <= d.staggerThresholds[i] + u.thresholdBonus) {
      u.staggerBroken.push(i);
      makeCtx(s, u).addStatus(u, 'stagger_countdown', 1, 0);
      pushEvent(s, 'info', `${nameOf(u)} reçoit « Stagger Count Down » : Stagger au prochain tour !`, { uid: u.uid });
      return;
    }
  }
}

function doStagger(s: BattleState, u: Unit): void {
  if (u.staggered) return;
  u.staggered = true;
  u.staggerLeft = CONFIG.STAGGER_TURNS + 1;
  pushEvent(s, 'stagger', `${nameOf(u)} est en STAGGER !`, { uid: u.uid });
  applySp(s, u, CONFIG.SP_EVENTS.staggered, 'Stagger');
  const h = defOf(u).hooks?.onStagger;
  if (h) h(makeCtx(s, u));
}

function applySp(s: BattleState, u: Unit, delta: number, reason?: string): void {
  if (!delta) return;
  const before = u.sp;
  u.sp = Math.max(defOf(u).spMin ?? CONFIG.SP_MIN, clampSp(u.sp + delta));
  const real = u.sp - before;
  if (real !== 0) {
    pushEvent(s, 'sanity', `${nameOf(u)} ${real > 0 ? '+' : ''}${real} SP${reason ? ` (${reason})` : ''} → ${u.sp}`, { uid: u.uid, delta: real, sp: u.sp });
  }
}

export function checkDeath(s: BattleState, u: Unit, source: Unit | null): void {
  if (!u.alive || u.hp > 0) return;
  const lethal = defOf(u).hooks?.onLethal;
  if (lethal) {
    const saved = lethal(makeCtx(s, u, { attacker: source }), source);
    if (saved && u.hp > 0) return;
    if (saved) u.hp = Math.max(1, u.hp);
    if (u.hp > 0) return;
  }
  u.hp = 0;
  u.alive = false;
  u.staggered = false;
  pushEvent(s, 'death', `${nameOf(u)} est éliminé !`, { uid: u.uid });
  if (source && source.alive && source.team !== u.team) {
    applySp(s, source, CONFIG.SP_EVENTS.killEnemy, 'élimination');
  }
  for (const a of s.units) {
    if (a.alive && a.team === u.team) applySp(s, a, CONFIG.SP_EVENTS.allyDeath, 'allié éliminé');
  }
  for (const x of s.units) {
    if (!x.alive && x.uid !== u.uid) continue;
    const h = defOf(x).hooks?.onAnyDeath;
    if (h && x.alive) h(makeCtx(s, x), u);
  }
}

// ---------------------------------------------------------------------
//  Dégâts
// ---------------------------------------------------------------------
export function damageFixed(
  s: BattleState, u: Unit, amount: number, source: Unit | null, label: string,
  opts: { type?: import('./types').DamageType; ignoreShield?: boolean; noStagger?: boolean } = {},
): number {
  if (!u.alive || amount <= 0) return 0;
  if (u.invulnerable) {
    pushEvent(s, 'damage', `${nameOf(u)} est invulnérable (${label} annulé).`, { uid: u.uid, amount: 0, label });
    return 0;
  }
  let dmg = Math.round(amount);
  const sh = u.statuses['shield'];
  if (sh && !opts.ignoreShield) {
    const absorbed = Math.min(sh.potency, dmg);
    sh.potency -= absorbed;
    dmg -= absorbed;
    if (sh.potency <= 0) delete u.statuses['shield'];
    if (absorbed) pushEvent(s, 'damage', `${nameOf(u)} : Shield absorbe ${absorbed}.`, { uid: u.uid, shield: absorbed });
  }
  if (dmg > 0) {
    u.hp = Math.max(0, u.hp - dmg);
    u.stats.taken += dmg;
    if (source) source.stats.dealt += dmg;
    pushEvent(s, 'damage', `${nameOf(u)} subit ${dmg} dégâts (${label}). PV ${u.hp}/${u.maxHp}`, { uid: u.uid, amount: dmg, label, hp: u.hp });
    const h = defOf(u).hooks?.onDamaged;
    if (h) h(makeCtx(s, u, { attacker: source, amount: dmg }), dmg, source, null);
    if (!opts.noStagger) checkStagger(s, u);
    checkDeath(s, u, source);
  }
  return dmg;
}

function levelMult(attacker: Unit, rt: SkillRuntime, target: Unit): number {
  const off = defOf(attacker).offense + p(attacker, 'offense_level_up') - p(attacker, 'offense_level_down') + rt.offenseLevelBonus;
  const defn = defOf(target).defense + p(target, 'defense_level_up') - p(target, 'defense_level_down');
  const d = off - defn;
  return 1 + d / (Math.abs(d) + CONFIG.LEVEL_K);
}

const p = (u: Unit, id: string) => u.statuses[id]?.potency ?? 0;

// ---------------------------------------------------------------------
//  Puissance
// ---------------------------------------------------------------------
function coinPowerOf(s: BattleState, u: Unit, rt: SkillRuntime, coin: CoinRuntime, isClash: boolean): number {
  if (coin.fixedPower !== undefined) return coin.fixedPower;
  let v = coin.power;
  v += p(u, 'coin_power_up') - p(u, 'coin_power_down');
  if (coin.power > 0) v += p(u, 'plus_coin_boost') - p(u, 'plus_coin_drop');
  const h = defOf(u).hooks?.coinPowerMod;
  if (h) v += h(makeCtx(s, u, { sk: rt, coin }), rt, coin, isClash);
  const par = p(u, 'paralyze');
  if (par > coin.index && !rt.def.id.startsWith('__')) v = Math.min(v, 0);
  return v;
}

export function skillBasePower(u: Unit, rt: SkillRuntime, isClash: boolean): number {
  let v = rt.base + p(u, 'base_power_up') - p(u, 'base_power_down') + rt.finalPower + p(u, 'power_up') - p(u, 'power_down');
  if (isClash) v += rt.clashPower + p(u, 'clash_power_up') - p(u, 'clash_power_down');
  else v += rt.attackPower + p(u, 'attack_power_up') - p(u, 'attack_power_down');
  if (rt.def.kind === 'evade') v += p(u, 'defense_power_up') - p(u, 'defense_power_down');
  return v;
}

export function flipCoin(s: BattleState, u: Unit): boolean {
  return nextRand(s) < headChance(u.sp);
}

// ---------------------------------------------------------------------
//  Construction d'un SkillRuntime
// ---------------------------------------------------------------------
export function getSkillDef(u: Unit, skillId: string): SkillDef {
  const sk = defOf(u).skills.find((x) => x.id === skillId);
  if (!sk) throw new Error(`Compétence inconnue ${skillId} pour ${u.charId}`);
  return sk;
}

export function buildRuntime(s: BattleState, u: Unit, def: SkillDef, target: Unit | null, free = false): SkillRuntime {
  const rt: SkillRuntime = {
    def, owner: u.uid, base: def.basePower, finalPower: 0, clashPower: 0, attackPower: 0, dmgBonus: 0,
    offenseLevelBonus: 0, cancelled: false, hitsAll: def.target === 'all', temp: {}, free,
    coins: def.coins.map((cd, i) => ({
      index: i, def: cd, power: cd.power ?? def.coinPower, unbreakable: !!cd.unbreakable || !!defOf(u).unbreakableCoins?.(u), dmgBonus: cd.dmgBonus ?? 0,
    })),
  };
  if (def.cost && !free) {
    u.res[def.cost.res] = (u.res[def.cost.res] ?? 0) - def.cost.amount;
  }
  registerUse(s, u, rt);
  pushEvent(s, 'skill', `${nameOf(u)} utilise ${def.name}${target && def.target !== 'self' ? ` sur ${nameOf(target)}` : ''}.`, {
    uid: u.uid, skill: def.id, target: target?.uid, sin: def.sin, ultimate: def.slot === 'ex',
  });
  if (def.slot === 'ex') pushEvent(s, 'ultimate', `★ ${nameOf(u)} déclenche ${def.name} ★`, { uid: u.uid, skill: def.id });
  if (def.onUse) def.onUse(makeCtx(s, u, { target, sk: rt }), rt);
  const ch = defOf(u).hooks?.onSkillUsed;
  if (ch) ch(makeCtx(s, u, { target, sk: rt }), rt);
  // Affichage : état réel des pièces (Unbreakable ajoutées par onUse) pour l'intro de la compétence.
  { const sev = [...s.events].reverse().find((e) => e.kind === 'skill' && (e.data as { uid?: string } | undefined)?.uid === u.uid); if (sev?.data) sev.data.unb = rt.coins.map((c) => c.unbreakable); }
  u.lastSkill = def.id;
  u.usedThisTurn = true;
  return rt;
}

/** Résonance : chaîne de même affinité (par équipe, persistante). */
function registerUse(s: BattleState, u: Unit, rt: SkillRuntime): void {
  const team = s.teams[u.team];
  const sin = rt.def.sin;
  team.sinCount[sin] = (team.sinCount[sin] ?? 0) + 1;
  if (team.chainSin === sin) team.chainLen += 1;
  else {
    team.chainSin = sin;
    team.chainLen = 1;
  }
  if (team.chainLen >= 3) {
    const r = CONFIG.RESONANCE.chain3;
    rt.clashPower += r.clashPower;
    rt.dmgBonus += r.dmg;
    for (const c of rt.coins) c.power += r.coinPower;
    applySp(s, u, CONFIG.SP_EVENTS.absoluteResonance, 'Absolute Resonance');
    pushEvent(s, 'resonance', `ABSOLUTE RESONANCE ${sin.toUpperCase()} ×${team.chainLen} (Clash +${r.clashPower}, Coin +${r.coinPower}, dégâts +${r.dmg * 100}%)`, { owner: u.owner, sin, len: team.chainLen, absolute: true });
  } else if (team.chainLen === 2) {
    const r = CONFIG.RESONANCE.chain2;
    rt.clashPower += r.clashPower;
    rt.dmgBonus += r.dmg;
    applySp(s, u, CONFIG.SP_EVENTS.resonance, 'Resonance');
    pushEvent(s, 'resonance', `Resonance ${sin.toUpperCase()} ×2 (Clash +${r.clashPower}, dégâts +${r.dmg * 100}%)`, { owner: u.owner, sin, len: 2, absolute: false });
  }
}

// ---------------------------------------------------------------------
//  Attaque (pièce par pièce)
// ---------------------------------------------------------------------
/** Exécute les pièces `coins` de rt sur target. Renvoie le nombre de pièces ayant touché. */
export function executeAttack(s: BattleState, attacker: Unit, rt: SkillRuntime, target: Unit, coins: CoinRuntime[]): number {
  if (rt.def.kind === 'evade' || !target.alive || !attacker.alive) return 0;
  const bf = rt.def.beforeAttack;
  if (bf) bf(makeCtx(s, attacker, { target, sk: rt, attacking: true }), rt);
  if (rt.cancelled) {
    pushEvent(s, 'info', `${nameOf(attacker)} : l'attaque ${rt.def.name} est ANNULÉE !`, { uid: attacker.uid, cancelled: true });
    return 0;
  }
  let hits = 0;
  let headsPower = 0;
  for (let i = 0; i < coins.length; i++) {
    if (!target.alive || !attacker.alive) break;
    const coin = coins[i];
    // Attaque de zone : une pièce n'est lancée qu'UNE fois, son résultat vaut pour tous les ennemis (dégâts simultanés).
    const reuseFlip = rt.hitsAll && (rt.temp['aoePass'] ?? 0) > 0 && rt.temp['f' + coin.index] !== undefined;
    let head: boolean;
    if (reuseFlip) head = !!rt.temp['f' + coin.index];
    else {
      head = flipCoin(s, attacker);
      if (rt.hitsAll) rt.temp['f' + coin.index] = head ? 1 : 0;
      // Bleed : se déclenche au lancer d'une pièce d'attaque du porteur.
      const bl = attacker.statuses['bleed'];
      if (bl) {
        const d = getStatusDef('bleed');
        d?.onOwnerCoinFlip?.(makeCtx(s, attacker), attacker, bl);
        if (!attacker.alive) break;
      }
    }
    const cp = coinPowerOf(s, attacker, rt, coin, false);
    if (head) headsPower += cp;
    const power = Math.max(0, skillBasePower(attacker, rt, false) + headsPower);
    pushEvent(s, 'coin', `${nameOf(attacker)} — Coin ${coin.index + 1}${coin.unbreakable ? ' (Unbreakable)' : ''} : ${head ? 'HEAD' : 'TAILS'} (puissance ${power})`, {
      uid: attacker.uid, coin: coin.index, head, power, unbreakable: coin.unbreakable, target: target.uid, sp: attacker.sp, skill: rt.def.id, all: !!rt.def.allAtOnce, aoe: rt.hitsAll, cp,
    });
    const cx = makeCtx(s, attacker, { target, sk: rt, coin, head, attacking: true });
    if (head) coin.def.onHead?.(cx);
    else coin.def.onTails?.(cx);
    if (rt.cancelled) {
      pushEvent(s, 'info', `${nameOf(attacker)} : l'attaque ${rt.def.name} est ANNULÉE !`, { uid: attacker.uid, cancelled: true });
      break;
    }
    if (!target.alive) break;
    // --- critique (Poise) ---
    let crit = false;
    const poise = attacker.statuses['poise'];
    if (rt.temp['critNext']) {
      crit = true;
      rt.temp['critNext'] = 0;
    } else if (poise && poise.count > 0 && poise.potency > 0) {
      if (nextRand(s) < Math.min(1, poise.potency * CONFIG.POISE_CRIT_PER_POTENCY)) {
        crit = true;
      }
    }
    if (crit && poise && poise.count > 0) removeStatusRaw(s, attacker, 'poise', 0, 1);
    // --- dégâts ---
    const dmg = computeDamage(s, attacker, target, rt, coin, power, crit);
    pushEvent(s, 'damage', `${nameOf(attacker)} touche ${nameOf(target)}${crit ? ' (CRITIQUE)' : ''} : ${dmg} dégâts.`, {
      uid: target.uid, from: attacker.uid, amount: dmg, crit, coin: coin.index,
    });
    const actual = dmg > 0 ? damageFixedCore(s, target, dmg, attacker, rt) : 0;
    hits++;
    cx.crit = crit;
    cx.amount = actual;
    // statuts réactifs de la cible
    for (const id of Object.keys(target.statuses)) {
      const st = target.statuses[id];
      const d = getStatusDef(id);
      if (st && d?.onOwnerHit && target.alive) d.onOwnerHit(makeCtx(s, target), target, st, attacker);
    }
    applySp(s, target, CONFIG.SP_EVENTS.hitTakenPerHit, 'touché');
    coin.def.onHit?.(cx);
    if (crit) coin.def.onCrit?.(cx);
    defOf(attacker).hooks?.onHitDealt?.(cx, actual, target, rt);
    if (!target.alive) {
      rt.def.onKill?.(cx, rt);
      defOf(attacker).hooks?.onKill?.(cx, target, rt);
    }
  }
  if (rt.hitsAll) rt.temp['aoePass'] = (rt.temp['aoePass'] ?? 0) + 1;
  if (!rt.temp['deferAfter']) rt.def.afterAttack?.(makeCtx(s, attacker, { target, sk: rt, attacking: true }), rt);
  return hits;
}

/** Dégâts d'une pièce : applique Shield + hooks onDamaged (avec sk). */
function damageFixedCore(s: BattleState, target: Unit, amount: number, attacker: Unit, rt: SkillRuntime): number {
  if (target.invulnerable) {
    pushEvent(s, 'damage', `${nameOf(target)} est invulnérable !`, { uid: target.uid, amount: 0 });
    return 0;
  }
  let dmg = amount;
  const sh = target.statuses['shield'];
  if (sh) {
    const absorbed = Math.min(sh.potency, dmg);
    sh.potency -= absorbed;
    dmg -= absorbed;
    if (sh.potency <= 0) delete target.statuses['shield'];
    pushEvent(s, 'damage', `${nameOf(target)} : Shield absorbe ${absorbed}.`, { uid: target.uid, shield: absorbed });
  }
  if (dmg > 0) {
    target.flags['hpBeforeHit'] = target.hp; // PV avant le coup (le hp est borné à 0 ensuite)
    target.hp = Math.max(0, target.hp - dmg);
    target.stats.taken += dmg;
    attacker.stats.dealt += dmg;
    pushEvent(s, 'damage', `PV ${nameOf(target)} : ${target.hp}/${target.maxHp}`, { uid: target.uid, hp: target.hp, hpOnly: true });
    const h = defOf(target).hooks?.onDamaged;
    if (h) h(makeCtx(s, target, { attacker, sk: rt, amount: dmg }), dmg, attacker, rt);
    if (rt.def.noStagger) delayStagger(s, target); else checkStagger(s, target);
    checkDeath(s, target, attacker);
  }
  return dmg;
}

export function computeDamage(
  s: BattleState, attacker: Unit, target: Unit, rt: SkillRuntime, coin: CoinRuntime, power: number, crit: boolean,
): number {
  if (power <= 0) return 0;
  const dt = rt.def.damageType;
  const sin = rt.def.sin;
  const ad = defOf(attacker);
  const td = defOf(target);
  let dealt = rt.dmgBonus + coin.dmgBonus + CONFIG.DAMAGE_UP_PER_POTENCY * (p(attacker, 'damage_up') - p(attacker, 'damage_down'));
  dealt += CONFIG.DAMAGE_UP_PER_POTENCY * (p(attacker, `${dt}_damage_up`) + p(attacker, `${sin}_damage_up`));
  const dm = ad.hooks?.damageDealtMod;
  if (dm) dealt += dm(makeCtx(s, attacker, { target, sk: rt }), target, rt);
  let taken = CONFIG.FRAGILE_PER_POTENCY * (p(target, 'fragile') + p(target, `${dt}_fragility`) + p(target, `${sin}_fragility`));
  taken = Math.min(taken, CONFIG.FRAGILE_MAX);
  taken -= Math.min(CONFIG.PROTECTION_MAX, CONFIG.PROTECTION_PER_POTENCY * p(target, 'protection'));
  const tm = td.hooks?.damageTakenMod;
  if (tm) taken += tm(makeCtx(s, target, { attacker, sk: rt }), attacker, rt);
  let v = power * levelMult(attacker, rt, target);
  v *= Math.max(0.1, 1 + dealt);
  v *= Math.max(0.1, 1 + taken);
  v *= td.res[dt] * td.sinRes[sin];
  v *= ad.dmgMult ?? 1;
  if (target.staggered) v *= CONFIG.STAGGER_DMG_MULT;
  if (crit) v *= CONFIG.CRIT_MULT + CONFIG.CRIT_DAMAGE_UP_PER_POTENCY * p(attacker, 'crit_damage_up');
  return Math.max(1, Math.round(v));
}

// ---------------------------------------------------------------------
//  Clash
// ---------------------------------------------------------------------
export interface ClashResult {
  winner: 'a' | 'b' | null;
}

function rollSide(s: BattleState, u: Unit, rt: SkillRuntime): { heads: boolean[]; power: number; base: number; steps: number[]; cp: number } {
  const heads = rt.coins.map(() => {
    const h = flipCoin(s, u);
    // Bleed : se déclenche à chaque pièce lancée d'une compétence d'attaque, y compris pendant un clash.
    const bl = u.statuses['bleed'];
    if (bl && rt.def.kind === 'attack' && u.alive) getStatusDef('bleed')?.onOwnerCoinFlip?.(makeCtx(s, u), u, bl);
    return h;
  });
  let power = skillBasePower(u, rt, true);
  const cap = defOf(u).clashCap;
  const base = Math.max(0, power);
  const steps: number[] = [];
  rt.coins.forEach((c, i) => {
    if (heads[i]) power += coinPowerOf(s, u, rt, c, true);
    if (cap !== undefined) power = Math.min(power, cap);
    steps.push(Math.max(0, power));
  });
  // Coin Power d'une pièce réussie : affiché même si aucune pièce n'est Head (affichage uniquement)
  const cp = rt.coins.length ? coinPowerOf(s, u, rt, rt.coins[0], true) : 0;
  return { heads, power: Math.max(0, cap !== undefined ? Math.min(power, cap) : power), base, steps, cp };
}

/** Pièces cassables restantes (les Unbreakable ne comptent pas). */
const breakable = (rt: SkillRuntime): number => rt.coins.filter((c) => !c.unbreakable).length;
const canClash = (u: Unit): boolean => u.alive && !u.staggered;

/**
 * Clash façon Limbus :
 *  - les deux camps lancent toutes leurs pièces ; la puissance la plus basse perd UNE pièce (la dernière pièce cassable) ;
 *  - une pièce Unbreakable ne se casse jamais et reste clashable : à chaque manche perdue son Coin Power est figé à 1 et la compétence perdante attaque APRÈS avoir été touchée ;
 *  - le clash se termine quand un camp n'a plus aucune pièce, après CLASH_UNBREAKABLE_ROUNDS manches où un camp n'a plus que des Unbreakable, ou dès que l'un des deux meurt / est Stagger.
 */
export function resolveClash(s: BattleState, A: { u: Unit; rt: SkillRuntime }, B: { u: Unit; rt: SkillRuntime }): ClashResult {
  pushEvent(s, 'clash', `⚔ CLASH : ${nameOf(A.u)} (${A.rt.def.name}) contre ${nameOf(B.u)} (${B.rt.def.name})`, {
    a: A.u.uid, b: B.u.uid, aSkill: A.rt.def.id, bSkill: B.rt.def.id,
    aU: A.rt.coins.map((c) => c.unbreakable), bU: B.rt.coins.map((c) => c.unbreakable),
  });
  let rounds = 0;
  let ties = 0;
  let lastLoser: 'a' | 'b' | null = null;
  let ubRounds = 0;
  while (A.rt.coins.length > 0 && B.rt.coins.length > 0 && rounds < CONFIG.CLASH_MAX_ROUNDS && canClash(A.u) && canClash(B.u)) {
    rounds++;
    const aPre = A.rt.coins.length, bPre = B.rt.coins.length;
    const aU = A.rt.coins.map((c) => c.unbreakable), bU = B.rt.coins.map((c) => c.unbreakable);
    const ra = rollSide(s, A.u, A.rt);
    if (!canClash(A.u)) break; // mort / Stagger pendant le lancer (Bleed…) : le clash s'arrête
    const rb = rollSide(s, B.u, B.rt);
    if (!canClash(A.u) || !canClash(B.u)) break;
    let loser: 'a' | 'b' | null = ra.power < rb.power ? 'a' : ra.power > rb.power ? 'b' : null;
    let tieBreak = false;
    const common = { a: A.u.uid, b: B.u.uid, aPower: ra.power, bPower: rb.power, aHeads: ra.heads, bHeads: rb.heads, aU, bU, aPre, bPre, aBase: ra.base, bBase: rb.base, aSteps: ra.steps, bSteps: rb.steps, aCP: ra.cp, bCP: rb.cp, aSkill: A.rt.def.id, bSkill: B.rt.def.id };
    if (loser === null) {
      ties++;
      pushEvent(s, 'clashRound', `Égalité ${ra.power} – ${rb.power} : aucune pièce perdue, on relance.`, { ...common, aCoins: A.rt.coins.length, bCoins: B.rt.coins.length, tie: true });
      if (ties < CONFIG.CLASH_TIE_REROLL_MAX) continue;
      // Garde-fou anti-boucle : pile ou face équitable.
      loser = nextRand(s) < 0.5 ? 'a' : 'b';
      tieBreak = true;
    }
    const L = loser === 'a' ? A : B;
    // La pièce cassée est la DERNIÈRE pièce cassable restante (les effets des dernières pièces sautent en premier).
    let idx = -1;
    for (let i = L.rt.coins.length - 1; i >= 0; i--) if (!L.rt.coins[i].unbreakable) { idx = i; break; }
    let note: string;
    if (idx >= 0) {
      L.rt.coins.splice(idx, 1);
      note = `${nameOf(L.u)} perd une pièce`;
    } else {
      note = `${nameOf(L.u)} n'a que des pièces Unbreakable : elles ne se brisent pas`;
    }
    // Unbreakable : elle ne se brise pas, mais dès qu'on perd une manche son Coin Power est figé à 1 (pour la suite du clash comme pour l'attaque).
    for (const c of L.rt.coins) if (c.unbreakable) c.fixedPower = 1;
    lastLoser = loser;
    pushEvent(s, 'clashRound', `${nameOf(A.u)} ${ra.power} vs ${rb.power} ${nameOf(B.u)} — ${note}${tieBreak ? ' (arbitrage pile/face)' : ''}. Pièces : ${A.rt.coins.length} / ${B.rt.coins.length}`, { ...common, loser, aCoins: A.rt.coins.length, bCoins: B.rt.coins.length });
    // Unbreakable : même quand il ne reste plus que des pièces Unbreakable (Coin Power figé à 1), elles restent clashables et le clash continue.
    // Garde-fou : au bout de CLASH_UNBREAKABLE_ROUNDS manches de ce type, le clash s'arrête et le dernier gagnant l'emporte.
    if ((breakable(A.rt) === 0 || breakable(B.rt) === 0) && ++ubRounds >= CONFIG.CLASH_UNBREAKABLE_ROUNDS) break;
  }
  let winner: 'a' | 'b' | null = null;
  const aOk = canClash(A.u), bOk = canClash(B.u);
  if (aOk && !bOk) winner = 'a';
  else if (bOk && !aOk) winner = 'b';
  else if (aOk && bOk && lastLoser && (breakable(A.rt) === 0 || breakable(B.rt) === 0)) winner = lastLoser === 'a' ? 'b' : 'a';
  else if (aOk && bOk && A.rt.coins.length > 0 && B.rt.coins.length === 0) winner = 'a';
  else if (aOk && bOk && B.rt.coins.length > 0 && A.rt.coins.length === 0) winner = 'b';
  concludeClash(s, A, B, winner);
  return { winner };
}


type Side = { u: Unit; rt: SkillRuntime };
/** Fin d'un clash ou d'une esquive : Unbreakable figées, Sanity, statistiques et effets de victoire / défaite. */
function concludeClash(s: BattleState, A: Side, B: Side, winner: 'a' | 'b' | null): void {
  if (winner) {
    const W = winner === 'a' ? A : B;
    const L = winner === 'a' ? B : A;
    // Unbreakable survivantes du perdant : Coin Power figé à 1 (elles attaqueront après avoir été touchées).
    if (canClash(L.u)) for (const c of L.rt.coins) if (c.unbreakable) c.fixedPower = 1;
    pushEvent(s, 'clash', `${nameOf(W.u)} remporte le Clash !`, { winner: W.u.uid, loser: L.u.uid });
    W.u.stats.clashWon++;
    L.u.stats.clashLost++;
    applySp(s, W.u, CONFIG.SP_EVENTS.clashWin, 'Clash gagné');
    applySp(s, L.u, CONFIG.SP_EVENTS.clashLose, 'Clash perdu');
    W.rt.def.onClashWin?.(makeCtx(s, W.u, { target: L.u, sk: W.rt }), W.rt);
    L.rt.def.onClashLose?.(makeCtx(s, L.u, { target: W.u, sk: L.rt }), L.rt);
    defOf(W.u).hooks?.onClashResult?.(makeCtx(s, W.u, { target: L.u, sk: W.rt }), W.rt, true);
    defOf(L.u).hooks?.onClashResult?.(makeCtx(s, L.u, { target: W.u, sk: L.rt }), L.rt, false);
  } else {
    pushEvent(s, 'clash', `Clash interrompu.`, {});
  }
}

/**
 * ESQUIVE (« dodge ») : ce n'est pas un clash. La pièce de l'esquive est relancée contre CHAQUE pièce adverse, l'une après l'autre,
 * avec uniquement cette pièce de l'attaquant (Base Power + Coin Power si Head) :
 *  - l'esquive fait mieux : la pièce adverse est effacée (même Unbreakable), l'esquive reste intacte et on passe à la pièce suivante ;
 *  - l'esquive fait moins bien : elle est brisée, les pièces restantes (celle-ci comprise) touchent normalement ;
 *  - égalité : on relance.
 * Toutes les pièces adverses effacées = l'esquive gagne.
 */
export function resolveDodge(s: BattleState, A: Side, B: Side): ClashResult {
  pushEvent(s, 'clash', `⚔ CLASH : ${nameOf(A.u)} (${A.rt.def.name}) contre ${nameOf(B.u)} (${B.rt.def.name})`, {
    a: A.u.uid, b: B.u.uid, aSkill: A.rt.def.id, bSkill: B.rt.def.id,
    aU: A.rt.coins.map((c) => c.unbreakable), bU: B.rt.coins.map((c) => c.unbreakable),
  });
  let rounds = 0, ties = 0;
  let dodgerBroke = false;
  while (A.rt.coins.length > 0 && B.rt.coins.length > 0 && rounds < CONFIG.CLASH_MAX_ROUNDS && canClash(A.u) && canClash(B.u)) {
    rounds++;
    const coin = A.rt.coins[0];
    const aPre = A.rt.coins.length, bPre = B.rt.coins.length;
    const aU = [coin.unbreakable], bU = B.rt.coins.map((c) => c.unbreakable);
    const head = flipCoin(s, A.u);
    const bl = A.u.statuses['bleed'];
    if (bl && A.rt.def.kind === 'attack' && A.u.alive) getStatusDef('bleed')?.onOwnerCoinFlip?.(makeCtx(s, A.u), A.u, bl);
    if (!canClash(A.u)) break;
    const aBase = Math.max(0, skillBasePower(A.u, A.rt, true));
    const aCP = coinPowerOf(s, A.u, A.rt, coin, true);
    const aPower = Math.max(0, aBase + (head ? aCP : 0));
    const rb = rollSide(s, B.u, B.rt);
    if (!canClash(A.u) || !canClash(B.u)) break;
    const common = { a: A.u.uid, b: B.u.uid, aPower, bPower: rb.power, aHeads: [head], bHeads: rb.heads, aU, bU, aPre, bPre, aBase, bBase: rb.base, aSteps: [aPower], bSteps: rb.steps, aCP, bCP: rb.cp, aSkill: A.rt.def.id, bSkill: B.rt.def.id, dodge: true };
    if (aPower === rb.power) {
      ties++;
      pushEvent(s, 'clashRound', `Égalité ${aPower} – ${rb.power} : l'esquive est relancée.`, { ...common, aCoins: aPre, bCoins: bPre, tie: true });
      if (ties < CONFIG.CLASH_TIE_REROLL_MAX) continue;
      if (nextRand(s) < 0.5) { A.rt.coins.shift(); } else { B.rt.coins.length = 0; dodgerBroke = true; }
      if (dodgerBroke) break;
      continue;
    }
    if (rb.power > aPower) {
      A.rt.coins.shift();
      pushEvent(s, 'clashRound', `${nameOf(A.u)} ${aPower} vs ${rb.power} ${nameOf(B.u)} — ${nameOf(B.u)} ESQUIVE la pièce ${coin.index + 1}${coin.unbreakable ? ' (Unbreakable)' : ''} : elle est effacée. Pièces : ${A.rt.coins.length} / ${B.rt.coins.length}`, { ...common, loser: 'a', aCoins: A.rt.coins.length, bCoins: B.rt.coins.length });
    } else {
      B.rt.coins.length = 0;
      dodgerBroke = true;
      pushEvent(s, 'clashRound', `${nameOf(A.u)} ${aPower} vs ${rb.power} ${nameOf(B.u)} — ${nameOf(B.u)} rate son esquive : elle est brisée. Pièces : ${A.rt.coins.length} / 0`, { ...common, loser: 'b', aCoins: A.rt.coins.length, bCoins: 0 });
      break;
    }
  }
  let winner: 'a' | 'b' | null = null;
  if (canClash(A.u) && canClash(B.u)) winner = dodgerBroke ? 'a' : A.rt.coins.length === 0 ? 'b' : null;
  else if (canClash(A.u)) winner = 'a';
  else if (canClash(B.u)) winner = 'b';
  concludeClash(s, A, B, winner);
  return { winner };
}

// ---------------------------------------------------------------------
//  Contexte de hooks
// ---------------------------------------------------------------------
export function makeCtx(s: BattleState, self: Unit, ex: CtxExtra = {}): Ctx {
  const c: Ctx = {
    state: s, self,
    target: ex.target ?? null, attacker: ex.attacker ?? null, sk: ex.sk ?? null, coin: ex.coin ?? null,
    head: ex.head ?? false, crit: ex.crit ?? false, amount: ex.amount ?? 0, attacking: ex.attacking ?? false,
    log: (text, kind = 'info', data) => pushEvent(s, kind, text, data),
    rand: () => nextRand(s),
    randInt: (a, b) => rInt(s, a, b),
    def: defOf,
    enemiesOf: (u) => enemiesOf(s, u),
    alliesOf: (u) => alliesOf(s, u),
    status: (u, id) => u.statuses[id],
    potency: (u, id) => u.statuses[id]?.potency ?? 0,
    count: (u, id) => u.statuses[id]?.count ?? 0,
    addStatus: (u, id, potency, count = 0, opts) => addStatusRaw(s, u, id, potency, count, opts),
    removeStatus: (u, id, potency = 0, count = 0) => removeStatusRaw(s, u, id, potency, count),
    clearStatus: (u, id) => {
      delete u.statuses[id];
    },
    consumeCount: (u, id, n) => {
      const st = u.statuses[id];
      if (!st) return 0;
      const used = Math.min(st.count, n);
      removeStatusRaw(s, u, id, 0, used);
      return used;
    },
    consumePotency: (u, id, n) => {
      const st = u.statuses[id];
      if (!st) return 0;
      const used = Math.min(st.potency, n);
      removeStatusRaw(s, u, id, used, 0);
      return used;
    },
    getRes: (u, k) => u.res[k] ?? 0,
    setRes: (u, k, v) => {
      const rd = defOf(u).resources.find((r) => r.key === k);
      u.res[k] = rd ? Math.max(0, Math.min(rd.max, v)) : v;
    },
    addRes: (u, k, d) => {
      c.setRes(u, k, (u.res[k] ?? 0) + d);
      return u.res[k];
    },
    flag: (u, k) => u.flags[k],
    setFlag: (u, k, v) => {
      u.flags[k] = v;
    },
    heal: (u, amount) => {
      if (!u.alive || amount <= 0) return;
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + Math.round(amount));
      if (u.hp > before) pushEvent(s, 'heal', `${nameOf(u)} récupère ${u.hp - before} PV.`, { uid: u.uid, amount: u.hp - before, hp: u.hp });
    },
    damageFixed: (u, amount, source = null, label = 'effet', opts) => damageFixed(s, u, amount, source ?? null, label, opts),
    changeSp: (u, delta, reason) => applySp(s, u, delta, reason),
    forceStagger: (u) => doStagger(s, u),
    triggerTremorBurst: (u) => tremorBurst(s, u),
    activateStatus: (u, id) => {
      const st = u.statuses[id];
      if (!st) return;
      damageFixed(s, u, st.potency, null, `${id === 'burn' ? 'Burn' : 'Bleed'} (activé)`);
      removeStatusRaw(s, u, id, 0, 1);
    },
    useFree: (owner, skillId, target) => useFree(s, owner, skillId, target),
    kill: (u, source = null) => {
      u.hp = 0;
      checkDeath(s, u, source);
    },
    skillOf: (id, owner) => (owner ?? self) && defOf(owner ?? self).skills.find((x) => x.id === id),
    reload: (u, id = 'ammo', to) => {
      const max = to ?? (u.res['ammoMax'] ?? getStatusDef(id)?.maxPotency ?? 0);
      u.statuses[id] = { potency: max, count: 0 };
      pushEvent(s, 'status', `${nameOf(u)} RELOAD (${id} ${max}).`, { uid: u.uid, status: id, reload: true });
    },
  };
  return c;
}

export function tremorBurst(s: BattleState, u: Unit): void {
  const t = u.statuses['tremor'];
  if (!t || !u.alive) return;
  const bonus = Math.min(CONFIG.TREMOR_BURST_CAP, Math.round(t.potency * CONFIG.TREMOR_BURST_PER_POTENCY));
  u.thresholdBonus = Math.min(CONFIG.TREMOR_THRESHOLD_TURN_CAP, u.thresholdBonus + bonus);
  pushEvent(s, 'status', `TREMOR BURST sur ${nameOf(u)} : seuil de Stagger +${bonus}% (total +${u.thresholdBonus}%).`, { uid: u.uid, burst: true, bonus });
  // Scorch (Rodion) : convertit du Burn en dégâts fixes supplémentaires.
  if (u.flags['scorch']) {
    const b = u.statuses['burn'];
    if (b) damageFixed(s, u, Math.ceil(b.potency * 1.5), null, 'Tremor - Scorch');
    u.flags['scorch'] = false;
  }
  checkStagger(s, u);
}

// ---------------------------------------------------------------------
//  Compétence gratuite (suite / contre) : toujours « unopposed »
// ---------------------------------------------------------------------
export function useFree(s: BattleState, owner: Unit, skillId: string, target: Unit | null): void {
  if (!owner.alive) return;
  const def = getSkillDef(owner, skillId);
  const tg = target && target.alive ? target : enemiesOf(s, owner)[0] ?? null;
  if (!tg && def.target !== 'self') return;
  const rt = buildRuntime(s, owner, def, tg, true);
  if (def.target === 'all') {
    for (const e of enemiesOf(s, owner)) executeAttack(s, owner, rt, e, rt.coins);
  } else if (tg) {
    executeAttack(s, owner, rt, tg, rt.coins);
  }
}

// ---------------------------------------------------------------------
//  Utilitaires de planification
// ---------------------------------------------------------------------
export function getAvailableSkills(s: BattleState, u: Unit): SkillDef[] {
  const d = defOf(u);
  const ok = d.skills.filter((sk) => {
    if (sk.available && !sk.available(u, s)) return false;
    if (sk.cost && (u.res[sk.cost.res] ?? 0) < sk.cost.amount) return false;
    return true;
  });
  const forced = ok.find((sk) => sk.forced?.(u, s));
  if (forced) return [forced];
  // retire les compétences remplacées
  const replaced = new Set(ok.filter((sk) => sk.replaces).map((sk) => sk.replaces as string));
  // une compétence sans `available` explicite et non « alternative » n'apparaît que si elle n'est pas remplacée
  const list = ok.filter((sk) => !replaced.has(sk.id) && !(sk.replaces === undefined && sk.available === undefined && sk.slot === 'hidden'));
  if (!CONFIG.SKILL_DECK.enabled || u.hand.length === 0) return list;
  // Deck : seules les compétences des 2 cartes de la main (S1/S2/S3) + les actions spéciales (ex, def) sont jouables.
  const byTier = list.filter((sk) => u.hand.includes(sk.slot) || sk.slot === 'ex' || sk.slot === 'def');
  return byTier.some((sk) => u.hand.includes(sk.slot)) ? byTier : list;
}

export function canAct(u: Unit): boolean {
  return u.alive && !u.staggered && !u.statuses['stunned'] && !u.statuses['pride_king'];
}

export function sinOfSkill(sk: SkillDef): Sin {
  return sk.sin;
}

export type { Action };
