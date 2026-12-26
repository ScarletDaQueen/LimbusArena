import type { CharacterDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  OUTIS — The House of Spiders: The Middle Nursefather
//  Source : fiche Prydwen (kit officiel). Seules les valeurs numériques sont adaptées au PvP.
//  Adaptations PvP 2v2 (documentées dans `notes`) :
//   - Grudge / Vengeance Tattoo : gagnés en encaissant des coups, convertis 5 Grudge -> 1 Tattoo (max 3).
//   - Stamp of Vengeance remplace le S3 de base dès qu'elle a un Tattoo ou 12 Grudge.
//   - « Good Girl » (sacrifice) : une fois par combat, en fin de tour sous Lævateinn, si un allié a < 20 % PV.
//   - Rising Fever : -1 par Stamp, et -1 en fin de tour si 2 compétences Envy ont été utilisées.
// =====================================================================
export const OUTIS_TUNING = {
  grudgePerTattoo: 5,
  tattooMax: 3,
  grudgeOnHit: 2,
  grudgeOnHitPerTurn: 2,
  grudgeForStamp: 12,
  fever: { sealed: 1, first: 2, second: 2 },
  /** Chance que Time to Unpack! se déclenche automatiquement après un Stamp of Vengeance (Rising Fever à 0). */
  unpackChance: 0.5,
  /** Garantie : Time to Unpack est obligatoire si le dernier remonte à 2 tours ou plus (ou si aucun depuis le début). */
  unpackForcedAfter: 2,
  unpackBelowHpPct: 0.8,
  leavBurnAll: 3,
  leavSpCost: 5,
  gritHpPct: 0.5,
  gritStacks: 3,
  gritReduction: 0.3,
  goodGirlAllyHpPct: 0.2,
  goodGirlTattooDmg: 0.1,
  hasteWhenUnsealed: 1,
  extraDmgCap: 0.4,
  counterShieldPct: 0.3,
};
const T = OUTIS_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const seal = (u: Unit): number => Number(u.flags['seal'] ?? 0); // 0 scellé, 1, 2, 3 = Lævateinn
const laev = (u: Unit): boolean => seal(u) >= 3;
const tattoo = (u: Unit): number => u.res['tattoo'] ?? 0;
const bb = (t: Unit): number => (t.statuses['burn']?.potency ?? 0) + (t.statuses['bleed']?.potency ?? 0);

function addGrudge(c: Ctx, n: number): void {
  const u = c.self;
  let g = (u.res['grudge'] ?? 0) + n;
  let t = tattoo(u);
  while (g >= T.grudgePerTattoo && t < T.tattooMax) {
    g -= T.grudgePerTattoo;
    t++;
    c.log('Outis gagne un Vengeance Tattoo [Great Sister] !', 'status', { uid: u.uid, tattoo: t });
  }
  c.setRes(u, 'grudge', g);
  c.setRes(u, 'tattoo', t);
}

/** Convertit les N dernières pièces en Unbreakable (équivalent du nombre de Tattoos). */
function unbreakableFromTattoos(c: Ctx, sk: SkillRuntime, n = tattoo(c.self)): void {
  for (let i = 0; i < n && i < sk.coins.length; i++) sk.coins[sk.coins.length - 1 - i].unbreakable = true;
}

function plusPerSix(c: Ctx, sk: SkillRuntime): void {
  const n = Math.min(2, Math.floor(bb(tgt(c)) / 6));
  if (n) for (const k of sk.coins) k.power += n;
}

const bleed = (c: Ctx, pot: number, cnt = 0) => c.addStatus(tgt(c), 'bleed', pot, cnt);
const burn = (c: Ctx, pot: number, cnt = 0) => c.addStatus(tgt(c), 'burn', pot, cnt);

/** Dégâts supplémentaires d'un type, en % des dégâts de la pièce (Lævateinn / Tattoo). */
function extra(c: Ctx, pct: number, cap: number): void {
  const t = tgt(c);
  if (!t || !t.alive || c.amount <= 0) return;
  const p = Math.min(cap, pct);
  c.damageFixed(t, Math.round(c.amount * p), c.self, 'dégâts supplémentaires');
}

const statuses: StatusDef[] = [
  { id: 'ridiculous_grit', name: 'Ridiculous Grit', kind: 'buff', usesPotency: false, usesCount: true, maxCount: 9,
    desc: `-${T.gritReduction * 100} % de dégâts subis, résistances ramenées à Normal. -1 Count à chaque fin de tour.`,
    onTurnEnd(c, owner) { c.removeStatus(owner, 'ridiculous_grit', 0, 1); } },
  { id: 'avenging', name: 'Avenging My Family', kind: 'buff', usesPotency: false, usesCount: true, desc: '+20 % de dégâts Envy et +1 Final Power (permanent).' },
];

// ---------- Compétences ----------
const s1: SkillDef = {
  id: 'outis_s1', name: 'Stomping', slot: 's1', sin: 'lust', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 4, target: 'single',
  coins: [
    { onHit: (c) => { bleed(c, 0, 2); } },
    { onHit: (c) => { bleed(c, 1); if (seal(c.self) >= 1) c.addStatus(tgt(c), 'bind', 1, 0, { next: true }); } },
  ],
  description: 'Coin Power +1 par 6 (Burn+Bleed) sur la cible (max 2). Soigne 5 SP. Avec un Tattoo, la 2e pièce est Unbreakable.',
  onUse(c, sk) {
    plusPerSix(c, sk);
    c.changeSp(c.self, 5, 'Stomping');
    if (tattoo(c.self) > 0) sk.coins[1].unbreakable = true;
  },
};
const s12: SkillDef = {
  id: 'outis_s1_2', name: "I'll Gut You Like a Fish", slot: 's1', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 1, target: 'single',
  replaces: 'outis_s1', available: (u) => laev(u),
  coins: [
    { unbreakable: true, onHit: (c) => { bleed(c, 0, 2); } },
    { unbreakable: true, onHit: (c) => { burn(c, 4, 2); if (seal(c.self) >= 3) { c.addStatus(tgt(c), 'bind', 1, 0, { next: true }); c.addStatus(tgt(c), 'paralyze', 1, 0, { next: true }); } } },
  ],
  description: 'Exclusive à Lævateinn. 2 pièces Unbreakable. Avant l’attaque : gagne du Burn (nb de pièces). Après : -5 SP.',
  conditionText: 'Lævateinn dévoilée.',
  onUse(c, sk) { plusPerSix(c, sk); sk.offenseLevelBonus += Math.min(3, Math.floor(c.getRes(c.self, 'envyReson') / 2)); },
  beforeAttack(c, sk) { c.addStatus(c.self, 'burn', sk.coins.length, 0); },
  afterAttack(c, sk) { if (!sk.temp['sp']) { sk.temp['sp'] = 1; c.changeSp(c.self, -T.leavSpCost, 'Lævateinn'); } },
};
const s2: SkillDef = {
  id: 'outis_s2', name: "Don't Let Somethin' Like This Break You!", slot: 's2', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 4, target: 'single',
  coins: [
    { onHit: (c) => { bleed(c, 1); c.addStatus(tgt(c), 'bind', 1, 0, { next: true }); } },
    { onHit: (c) => { bleed(c, 2); c.addStatus(tgt(c), 'paralyze', 1, 0, { next: true }); } },
    { onHit: (c) => { if (c.sk && seal(c.self) >= 1) burn(c, 1); extra(c, Math.min(0.2, bb(tgt(c)) / 100), 0.2); } },
  ],
  description: 'Convertit autant de pièces en Unbreakable que de Tattoos. Donne +5 Aggro au prochain tour.',
  onUse(c, sk) { plusPerSix(c, sk); unbreakableFromTattoos(c, sk); c.addStatus(c.self, 'aggro', 1, 0, { next: true }); },
};
const s22: SkillDef = {
  id: 'outis_s2_2', name: 'Gut Stab [Lævateinn]', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 3, target: 'single',
  replaces: 'outis_s2', available: (u) => laev(u),
  coins: [
    { unbreakable: true, onHit: (c) => { burn(c, 4); } },
    { unbreakable: true, onHit: (c) => { bleed(c, 4); } },
    { unbreakable: true, onHit: (c) => { burn(c, 0, 1); } },
    { unbreakable: true, onHit: (c) => { bleed(c, 0, 2); } },
    { unbreakable: true, onHit: (c) => { c.addStatus(tgt(c), 'bind', 1, 0, { next: true }); c.addStatus(tgt(c), 'paralyze', 1, 0, { next: true }); } },
  ],
  description: '5 pièces Unbreakable. Final Power +1 si la cible a 4+ (Burn+Bleed). Avant : gagne du Burn. Après : -5 SP. +5 Aggro.',
  conditionText: 'Lævateinn dévoilée.',
  onUse(c, sk) { if (bb(tgt(c)) >= 4) sk.finalPower += 1; c.addStatus(c.self, 'aggro', 1, 0, { next: true }); },
  beforeAttack(c, sk) { c.addStatus(c.self, 'burn', sk.coins.length, 0); },
  afterAttack(c, sk) { if (!sk.temp['sp']) { sk.temp['sp'] = 1; c.changeSp(c.self, -T.leavSpCost, 'Lævateinn'); } },
};
const stampCommon = (c: Ctx, sk: SkillRuntime): void => {
  sk.finalPower += Math.min(3, Math.floor(bb(tgt(c)) / 4));
  sk.finalPower += Math.min(3, tattoo(c.self));
  unbreakableFromTattoos(c, sk);
  if (c.self.statuses['avenging']) { sk.finalPower += 1; sk.dmgBonus += 0.2; }
};
const s3: SkillDef = {
  id: 'outis_s3', name: 'Stamp of Vengeance', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 3, target: 'single',
  available: (u) => tattoo(u) >= 1 || (u.res['grudge'] ?? 0) >= T.grudgeForStamp || !!u.flags['stampUnlocked'],
  coins: [
    { onHit: (c) => { bleed(c, 3); if (seal(c.self) >= 1) burn(c, 3); } },
    { onHit: (c) => { bleed(c, 0, 1); } },
    { onHit: (c) => { bleed(c, 2); } },
    { onHit: (c) => { bleed(c, 0, 1); } },
  ],
  description: 'Final Power +1 par 4 (Burn+Bleed) (max 3) et par Tattoo (max 3). Pièces Unbreakable = nb de Tattoos. Consomme tout le Grudge.',
  conditionText: 'Disponible avec 1+ Tattoo ou 12+ Grudge.',
  onUse(c, sk) { c.self.flags['stampUsed'] = true; stampCommon(c, sk); if (c.getRes(c.self, 'envyReson') >= 6) sk.coins.forEach((k) => (k.power += 1)); c.addRes(c.self, 'fever', -1); },
  afterAttack(c, sk) {
    if (!sk.temp['gc']) { sk.temp['gc'] = 1; c.setRes(c.self, 'grudge', 0); }
    // Rework : Time to Unpack! se déclenche AUTOMATIQUEMENT (au hasard) juste après un Stamp of Vengeance.
    if (!sk.temp['unp']) {
      sk.temp['unp'] = 1;
      const u = c.self;
      const since = c.state.turn - Number(u.flags['unpackTurn'] ?? 0);
      const forced = since >= T.unpackForcedAfter; // garantie : jamais plus de 2 tours sans Unpack
      if (u.alive && seal(u) < 3 && (u.res['fever'] ?? 0) <= 0 && (forced || c.rand() < T.unpackChance)) {
        u.flags['unpackTurn'] = c.state.turn;
        c.log(forced ? 'Time to Unpack ! devient OBLIGATOIRE (2 tours écoulés).' : 'Rising Fever épuisée : TIME TO UNPACK ! se déclenche d’elle-même.', 'info', { uid: u.uid, autoUnpack: true });
        c.useFree(u, 'outis_s3_3', tgt(c));
      }
    }
  },
};
const s32: SkillDef = {
  id: 'outis_s3_2', name: 'Complete and Total Extermination [Lævateinn]', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 3, target: 'single',
  replaces: 'outis_s3', available: (u) => laev(u),
  coins: [
    { unbreakable: true, onHit: (c) => { burn(c, 4); } },
    { unbreakable: true, onHit: (c) => { burn(c, 0, 2); } },
    { unbreakable: true, onHit: (c) => { bleed(c, 4); extra(c, bb(tgt(c)) * 0.02, 0.5); } },
    { unbreakable: true, onHit: (c) => { bleed(c, 0, 2); extra(c, bb(tgt(c)) * 0.02, 0.5); } },
    { unbreakable: true, onHit: (c) => { extra(c, bb(tgt(c)) * 0.02, 0.25); extra(c, bb(tgt(c)) * 0.02, 0.25); } },
  ],
  description: '5 pièces Unbreakable. +1 % de dégâts par (Burn+Bleed) sur la cible (max 40 %). Avant : Burn. Après : -5 SP, consomme le Grudge.',
  conditionText: 'Lævateinn dévoilée.',
  onUse(c, sk) {
    stampCommon(c, sk);
    sk.dmgBonus += Math.min(T.extraDmgCap, bb(tgt(c)) / 100);
    if (tattoo(c.self) > 0) sk.coins.forEach((k) => (k.power += 1));
    c.addRes(c.self, 'fever', -1);
  },
  beforeAttack(c, sk) { c.addStatus(c.self, 'burn', sk.coins.length, 0); },
  afterAttack(c, sk) { if (!sk.temp['x']) { sk.temp['x'] = 1; c.changeSp(c.self, -T.leavSpCost, 'Lævateinn'); c.setRes(c.self, 'grudge', 0); } },
};
const s33: SkillDef = {
  id: 'outis_s3_3', name: 'Time to Unpack!', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 3, target: 'single',
  // Rework : jamais sélectionnable. Il se lance tout seul, au hasard (50 %), juste après un Stamp of Vengeance
  // une fois le Rising Fever à 0 (cf. afterAttack de Stamp of Vengeance).
  available: () => false,
  coins: [
    { unbreakable: true, onHit: (c) => { burn(c, 3); } },
    { unbreakable: true, onHit: (c) => { bleed(c, 3); } },
    { unbreakable: true },
    { unbreakable: true, onHit: (c) => { c.addStatus(tgt(c), 'envy_fragility', 2, 0, { next: true }); } },
  ],
  description: 'Retire un sceau de l’épée (Lævateinn au 3e : 3 Burn sur tout le monde). Se déclenche automatiquement (50 %) après un Stamp of Vengeance quand le Rising Fever est à 0.',
  conditionText: 'Automatique : après un Stamp of Vengeance, Rising Fever à 0, 50 % de chance.',
  onUse(_c, sk) { sk.dmgBonus += tattoo(_c.self) * 0.08; },
  afterAttack(c, sk) {
    if (sk.temp['unsealed']) return;
    sk.temp['unsealed'] = 1;
    const u = c.self;
    u.flags['seal'] = seal(u) + 1;
    u.flags['stampUsed'] = false;
    const st = seal(u);
    if (st === 1) c.addRes(u, 'fever', T.fever.first);
    else if (st === 2) c.addRes(u, 'fever', T.fever.second);
    else if (st >= 3) {
      c.log('✦ Outis libère LÆVATEINN ! Tout le champ de bataille s’embrase. ✦', 'transform', { uid: u.uid, laevateinn: true });
      for (const x of c.state.units) if (x.alive) c.addStatus(x, 'burn', T.leavBurnAll, 1);
    }
    c.log(`Sceau retiré (${st}/3).`, 'info', { uid: u.uid, seal: st });
  },
};
const goodGirl: SkillDef = {
  id: 'outis_goodgirl', name: "Good Girl. Your Sacrifice for the Family Won't Be Forgotten.", slot: 'hidden', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 16, coinPower: 0, target: 'single', unclashable: true, available: () => false,
  coins: [{ unbreakable: true, onHit: (c) => { burn(c, 3, 2); bleed(c, 3, 2); extra(c, 1.0, 1.0); } }],
  description: 'Sacrifice d’un allié affaibli : coup unique dévastateur sur un ennemi. Une fois par combat.',
  onUse(c, sk) {
    sk.finalPower += Math.min(3, tattoo(c.self));
    sk.dmgBonus += Math.min(1, tattoo(c.self) * T.goodGirlTattooDmg);
    if (bb(tgt(c)) >= 4) sk.finalPower += Math.min(3, Math.floor(bb(tgt(c)) / 4));
  },
};
const counter: SkillDef = {
  id: 'outis_def', name: 'Rule Violation', slot: 'def', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 4, target: 'single',
  coins: [{ onHit: (c) => { bleed(c, 2); } }, { onHit: (c) => { c.changeSp(c.self, 0); } }],
  description: 'Gagne un Shield égal à 30 % des PV manquants. Une garde offensive.',
  onUse(c) {
    const miss = c.self.maxHp - c.self.hp;
    if (miss > 0) c.addStatus(c.self, 'shield', Math.round(miss * T.counterShieldPct), 0);
  },
};

export const outis: CharacterDef = {
  id: 'outis', name: 'Outis', title: 'The House of Spiders: The Middle Nursefather', franchise: 'Limbus Company', color: '#8e44ad',
  source: 'https://www.prydwen.gg/limbus-company/identities/the-house-of-spiders-the-middle-nursefather-outis', official: true,
  description: 'Une mère de famille féroce : Burn, Bleed, Bind et Paralyze. Elle accumule du Grudge en encaissant, le convertit en Vengeance Tattoos et brise les sceaux de Lævateinn pour déchaîner des pièces Unbreakable.',
  hp: 270, speed: [4, 7], defense: 65, offense: 62, staggerThresholds: [50],
  res: { slash: 1, pierce: 2, blunt: 0.25 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s12, s2, s22, s3, s32, s33, goodGirl, counter],
  statuses,
  resources: [
    { key: 'grudge', label: 'Grudge', max: 30, initial: 0, color: '#c0392b', desc: '5 Grudge = 1 Vengeance Tattoo.' },
    { key: 'tattoo', label: 'Vengeance Tattoo', max: T.tattooMax, initial: 0, color: '#ff7a59', desc: 'Final Power, pièces Unbreakable et dégâts.' },
    { key: 'fever', label: 'Rising Fever', max: 6, initial: T.fever.sealed, color: '#f1c40f', desc: 'À 0 : Time to Unpack! (retire un sceau).' },
    { key: 'envyReson', label: 'Envy Resonance', max: 9, initial: 0, color: '#9acd32', desc: 'Compétences Envy utilisées ce tour (info).' },
  ],
  passives: [
    { id: 'smell', icon: 'outis_smell.webp', name: 'Smell of Blood and Fire', description: 'Identité Burn + Bleed. Après le 1er sceau, les compétences à Bleed infligent aussi du Burn.' },
    { id: 'sealed', icon: 'outis_sealed.webp', name: 'Sealed Sword [Lævateinn]', description: 'Trois sceaux. Rising Fever (1 → +2 → +2). À 0 Fever, chaque Stamp of Vengeance a 50 % de chance de déclencher Time to Unpack! automatiquement. Au 3e sceau : Lævateinn (3 Burn sur tous), compétences exclusives. Haste dès le 1er sceau.' },
    { id: 'grit', icon: 'outis_grit.webp', name: 'Ridiculous Grit / Un-stagger', description: `À ≤ 50 % PV : 3 Ridiculous Grit (-${T.gritReduction * 100} % dégâts, résistances à Normal). Se relève du 1er Stagger et gagne 15 Grudge.` },
    { id: 'book', icon: 'outis_book.webp', name: 'Book of Vengeance', description: '+2 Grudge quand elle est touchée (2×/tour). 5 Grudge = 1 Vengeance Tattoo [Great Sister].' },
    { id: 'thanks', icon: 'outis_thanks.webp', name: 'Thanks… Kiddo.', description: 'Sous Lævateinn, 1×/combat : en fin de tour, si un allié a < 20 % PV, il est sacrifié pour un coup unique dévastateur.' },
  ],
  notes: [
    'Adapté PvP : Grudge gagné en étant touchée (pas de factions Middle/Ishmael dans le roster).',
    'Stamp of Vengeance remplace le S3 de base avec 1+ Tattoo ou 12+ Grudge. Time to Unpack! se déclenche tout seul, au hasard (50 %), juste après un Stamp of Vengeance quand le Rising Fever est à 0 (chaque Stamp retire 1 Rising Fever). Le contre officiel est ici une garde Shield « Rule Violation ».',
    'Good Girl : déclenché en fin de tour plutôt qu’après un clash perdu de l’allié.',
  ],
  hooks: {
    onBattleStart(c) { c.self.flags['seal'] = 0; },
    onTurnStart(c) {
      const u = c.self;
      c.setRes(u, 'envyReson', 0);
      if (u.hp <= u.maxHp * T.gritHpPct && !u.flags['gritDone']) {
        u.flags['gritDone'] = true;
        c.addStatus(u, 'ridiculous_grit', T.gritStacks, 0);
        c.log('Outis : RIDICULOUS GRIT !', 'status', { uid: u.uid });
      }
    },
    onSkillUsed(c, sk) {
      if (sk.def.sin === 'envy') c.addRes(c.self, 'envyReson', 1);
    },
    onDamaged(c, _a, attacker) {
      const u = c.self;
      if (!attacker) return;
      if (u.flags['gTurn'] !== c.state.turn) { u.flags['gTurn'] = c.state.turn; u.flags['gN'] = 0; }
      if (Number(u.flags['gN']) < T.grudgeOnHitPerTurn) { u.flags['gN'] = Number(u.flags['gN']) + 1; addGrudge(c, T.grudgeOnHit); }
      if (u.hp <= u.maxHp * T.gritHpPct && !u.flags['gritDone']) {
        u.flags['gritDone'] = true;
        c.addStatus(u, 'ridiculous_grit', T.gritStacks, 0);
        c.log('Outis : RIDICULOUS GRIT !', 'status', { uid: u.uid });
      }
    },
    damageTakenMod(c) {
      return c.self.statuses['ridiculous_grit'] ? -T.gritReduction : 0;
    },
    onStagger(c) {
      if (!c.self.flags['firstStagger']) { c.self.flags['firstStagger'] = true; c.self.flags['recover'] = true; }
    },
    onKill(c, victim) {
      if (victim.team === c.self.team && victim.charId === 'outis') return;
    },
    onTurnEnd(c) {
      const u = c.self;
      if (u.flags['recover'] && u.staggered) {
        u.staggered = false; u.staggerLeft = 0; u.flags['recover'] = false;
        addGrudge(c, 15);
        c.log('Outis se relève du Stagger et gagne 15 Grudge !', 'stagger', { uid: u.uid, recover: true });
      }
      if (c.getRes(u, 'envyReson') >= 2) c.addRes(u, 'fever', -1);
      if (seal(u) >= 1) c.addStatus(u, 'haste', T.hasteWhenUnsealed, 0, { next: true });
      // Good Girl : sacrifice d'un allié affaibli.
      if (laev(u) && !u.flags['goodGirlDone']) {
        const ally = c.alliesOf(u).find((a) => a.uid !== u.uid && a.hp > 0 && a.hp < a.maxHp * T.goodGirlAllyHpPct);
        const foe = [...c.enemiesOf(u)].sort((a, b) => b.hp - a.hp)[0];
        if (ally && foe) {
          u.flags['goodGirlDone'] = true;
          c.log(`« Good Girl. » Outis sacrifie ${c.def(ally).name} !`, 'ultimate', { uid: u.uid });
          c.kill(ally, u);
          c.useFree(u, 'outis_goodgirl', foe);
          c.addStatus(u, 'avenging', 1, 0);
        }
      }
    },
  },
};
