import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  ERZA SCARLET « Titania, la Reine des Fées » — Fairy Tail.
//  Mage de Requip : elle change d'ARMURE avec sa défense (rotation Chevalier > Heaven's Wheel >
//  Flame Empress > Adamantine). Chaque armure REMPLACE ses compétences S2 / S3 et change ses dégâts.
//  Sa Magie monte chaque tour ; à 100, elle peut enfiler la Purgatory Armor (ultime, coûteux en PV).
// =====================================================================
export const ERZA_TUNING = {
  magicMax: 100, turnGain: 12, hitGain: 2, clashGain: 6,
  s3Cost: 30, exCost: 100,
  // Armures : 0 Chevalier (base) · 1 Heaven's Wheel · 2 Flame Empress · 3 Adamantine
  hwDmg: 0.10, hwBleed: 1,
  feDmg: 0.20, feTaken: 0.10, feBurn: 3,
  adTaken: -0.30, adDmg: -0.10, adShield: 18,
  swapHaste: 1,
  exSacrifice: 0.12, exFragile: 2,
};
const T = ERZA_TUNING;
const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const armor = (u: Unit): number => n(u, 'armor');
const mp = (u: Unit): number => u.res['magic'] ?? 0;
const ARMOR_NAME = ['Chevalier (Fairy Armor)', "Heaven's Wheel", 'Flame Empress', 'Adamantine'];
const gain = (c: Ctx, v: number): void => { c.addRes(c.self, 'magic', v); };
const tgt = (c: Ctx): Unit => c.target as Unit;

// ------------------------------------------------------------------ S1 (toutes armures)
const s1: SkillDef = {
  id: 'ere_s1', name: 'Fairy Cut', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { headText: 'Magie +4', onHead: (c) => gain(c, 4) }],
  afterAttack(c) { gain(c, 4); },
  description: "Deux coups d'épée précis. Head sur la 2e pièce : +4 Magie. Utilisable avec toutes les armures.",
};

// ------------------------------------------------------------------ S2 (une version par armure)
const s2: SkillDef = {
  id: 'ere_s2', name: 'Requip : Blade Dance', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'single', available: (u) => armor(u) === 0,
  coins: [{}, {}, { headText: 'Bleed 2/2', onHit: (c) => c.addStatus(tgt(c), 'bleed', 2, 2) }],
  description: "Chevalier : trois lames invoquées tour à tour. Le 3e coup inflige Bleed 2/2.",
};
const hw2: SkillDef = {
  id: 'ere_hw2', name: "Heaven's Wheel : Circle Sword", slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 2, coinPower: 2, target: 'single', allAtOnce: true, replaces: 'ere_s2', available: (u) => armor(u) === 1,
  coins: [{ onHead: (c) => c.addStatus(tgt(c), 'bleed', T.hwBleed, 1), headText: 'Bleed 1/1' }, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.hwBleed, 1), headText: 'Bleed 1/1' }, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.hwBleed, 1), headText: 'Bleed 1/1' }, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.hwBleed, 1), headText: 'Bleed 1/1' }, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.hwBleed, 1), headText: 'Bleed 1/1' }],
  conditionText: "Armure Heaven's Wheel.",
  description: "Une roue d'épées : 5 petites pièces tranchantes lancées d'un coup. Chaque Head inflige Bleed 1/1.",
};
const fe2: SkillDef = {
  id: 'ere_fe2', name: 'Flame Empress : Flame Blade', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s2', available: (u) => armor(u) === 2,
  coins: [{}, { headText: `Burn ${T.feBurn}/2`, onHit: (c) => c.addStatus(tgt(c), 'burn', T.feBurn, 2) }],
  conditionText: 'Armure Flame Empress.',
  description: `Une lame de feu : 2 grosses pièces. Le 2e coup inflige Burn ${T.feBurn}/2.`,
};
const ad2: SkillDef = {
  id: 'ere_ad2', name: 'Adamantine : Shield Bash', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: (u) => armor(u) === 3,
  coins: [{}, {}],
  afterAttack(c) { c.addStatus(c.self, 'shield', T.adShield, 0); },
  conditionText: 'Armure Adamantine.',
  description: `Coup de bouclier : 2 pièces contondantes. Elle gagne ${T.adShield} de Shield.`,
};

// ------------------------------------------------------------------ S3 (une version par armure)
const s3: SkillDef = {
  id: 'ere_s3', name: "Titania's Rampage", slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', cost: { res: 'magic', amount: T.s3Cost }, costText: `${T.s3Cost} Magie`,
  available: (u) => armor(u) === 0 && mp(u) >= T.s3Cost, coins: [{}, {}, {}, {}],
  afterAttack(c) { c.addStatus(c.self, 'haste', 1, 0, { next: true }); },
  conditionText: `${T.s3Cost} Magie.`,
  description: `Une volée d'épées invoquées : 4 pièces tranchantes. +1 Haste au prochain tour. Coûte ${T.s3Cost} Magie.`,
};
const hw3: SkillDef = {
  id: 'ere_hw3', name: "Heaven's Wheel : Blumenblatt", slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'all', allAtOnce: true, replaces: 'ere_s3', cost: { res: 'magic', amount: T.s3Cost }, costText: `${T.s3Cost} Magie`,
  available: (u) => armor(u) === 1 && mp(u) >= T.s3Cost,
  coins: [{ onHit: (c) => c.addStatus(tgt(c), 'bleed', 2, 1) }, { onHit: (c) => c.addStatus(tgt(c), 'bleed', 2, 1) }, { onHit: (c) => c.addStatus(tgt(c), 'bleed', 2, 1) }, { onHit: (c) => c.addStatus(tgt(c), 'bleed', 2, 1) }],
  conditionText: `Armure Heaven's Wheel. ${T.s3Cost} Magie.`,
  description: `« Blumenblatt ! » Des centaines d'épées s'abattent sur TOUS les ennemis : 4 pièces chacun, chaque coup inflige Bleed 2/1. Coûte ${T.s3Cost} Magie.`,
};
const fe3: SkillDef = {
  id: 'ere_fe3', name: 'Flame Empress : Blade of Embers', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 7, target: 'single', replaces: 'ere_s3', cost: { res: 'magic', amount: T.s3Cost }, costText: `${T.s3Cost} Magie`,
  available: (u) => armor(u) === 2 && mp(u) >= T.s3Cost,
  coins: [{}, {}, { headText: 'Burn 4/3', onHit: (c) => c.addStatus(tgt(c), 'burn', 4, 3) }],
  conditionText: `Armure Flame Empress. ${T.s3Cost} Magie.`,
  description: `3 pièces très lourdes. Le 3e coup inflige Burn 4/3 (si la cible brûle déjà, +2 Burn de plus avant l'attaque). Coûte ${T.s3Cost} Magie.`,
  beforeAttack(c) { if (c.target && c.count(c.target, 'burn') > 0) c.addStatus(c.target, 'burn', 2, 1); },
};
const ad3: SkillDef = {
  id: 'ere_ad3', name: 'Adamantine : Bulwark Charge', slot: 's3', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s3', cost: { res: 'magic', amount: T.s3Cost }, costText: `${T.s3Cost} Magie`,
  available: (u) => armor(u) === 3 && mp(u) >= T.s3Cost, coins: [{}, {}, {}],
  afterAttack(c) { c.addStatus(c.self, 'shield', T.adShield * 2, 0); c.addStatus(c.self, 'protection', 2, 0, { next: true }); },
  conditionText: `Armure Adamantine. ${T.s3Cost} Magie.`,
  description: `Charge de bouclier : 3 pièces contondantes. Elle gagne ${T.adShield * 2} de Shield et +2 Protection au prochain tour. Coûte ${T.s3Cost} Magie.`,
};

// ------------------------------------------------------------------ Défense : Requip
const requip: SkillDef = {
  id: 'ere_def', name: 'Requip !', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'self', coins: [{}],
  description: `Elle esquive en changeant d'armure (rotation : Chevalier, Heaven's Wheel, Flame Empress, Adamantine). Ses S2 / S3 se transforment et elle gagne +${T.swapHaste} Haste. Parade réussie : +8 Magie.`,
  onUse(c) {
    const u = c.self; const next = (armor(u) + 1) % 4;
    u.flags['armor'] = next;
    c.addStatus(u, 'haste', T.swapHaste, 0, { next: true });
    c.log(`ERZA : « Requip ! » — armure ${ARMOR_NAME[next]}.`, 'info', { uid: u.uid });
  },
  onClashWin(c) { gain(c, 8); },
};

// ------------------------------------------------------------------ EX : Purgatory Armor
const ex: SkillDef = {
  id: 'ere_ex', name: 'Purgatory Armor : Giant Sword', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 8, target: 'single', cost: { res: 'magic', amount: T.exCost }, costText: `${T.exCost} Magie`,
  available: (u) => mp(u) >= T.exCost, coins: [{}, {}, {}, {}],
  conditionText: `${T.exCost} Magie (jauge pleine).`,
  description: `L'armure la plus lourde : 4 pièces dévastatrices. Elle sacrifie ${T.exSacrifice * 100} % de ses PV max, repasse en armure Chevalier et subit Fragile ${T.exFragile} au prochain tour. Coûte ${T.exCost} Magie.`,
  afterAttack(c) {
    const u = c.self;
    const cost = Math.max(1, Math.round(u.maxHp * T.exSacrifice));
    c.damageFixed(u, cost, null, 'Purgatory Armor', { ignoreShield: true, noStagger: true });
    if (!u.alive) return;
    u.flags['armor'] = 0;
    c.addStatus(u, 'fragile', T.exFragile, 0, { next: true });
    c.log('La Purgatory Armor se brise : Erza reprend son armure de Chevalier.', 'info', { uid: u.uid });
  },
};

export const erza: CharacterDef = {
  id: 'erza', name: 'Erza', title: 'Titania, la Reine des Fées', franchise: 'Fairy Tail', color: '#c1272d',
  source: 'Fairy Tail (adaptation)', official: false,
  description: "Mage de Requip de Fairy Tail. Elle change d'armure avec sa défense : chaque armure transforme ses compétences (saignement, feu, bouclier). Sa Magie monte chaque tour pour libérer l'ultime Purgatory Armor.",
  hp: 220, speed: [3, 6], defense: 50, offense: 55, staggerThresholds: [50],
  res: { slash: 0.8, pierce: 1, blunt: 1.1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, hw2, fe2, ad2, s3, hw3, fe3, ad3, requip, ex],
  resources: [
    { key: 'magic', label: 'Magie', max: T.magicMax, initial: 20, color: '#e0463c', counter: true, desc: `+${T.turnGain} par tour, +${T.hitGain} par coup porté, +${T.clashGain} par Clash gagné. Paie les S3 (${T.s3Cost}) et l'ultime Purgatory Armor (${T.exCost}).` },
  ],
  statuses: [],
  passives: [
    { id: 'requip', icon: 'erza_requip.webp', name: 'Requip', description: `Sa défense « Requip ! » fait tourner l'armure : Chevalier, Heaven's Wheel, Flame Empress, Adamantine. Chaque armure remplace ses S2 et S3. Changer d'armure donne +${T.swapHaste} Haste au prochain tour.` },
    { id: 'magic', icon: 'erza_magic.webp', name: 'Réserve de Magie', description: `+${T.turnGain} Magie par tour, +${T.hitGain} par coup, +${T.clashGain} par Clash gagné (max ${T.magicMax}).` },
    { id: 'heaven', icon: 'erza_heaven.webp', name: "Heaven's Wheel", description: `Armure de vol : dégâts +${T.hwDmg * 100} %, ses attaques font saigner (Bleed) et sa S3 touche TOUS les ennemis.` },
    { id: 'flame', icon: 'erza_flame.webp', name: 'Flame Empress', description: `Armure de feu : dégâts +${T.feDmg * 100} % mais dégâts subis +${T.feTaken * 100} %. Ses coups infligent Burn.` },
    { id: 'adamantine', icon: 'erza_adamantine.webp', name: 'Adamantine', description: `Armure de garde : dégâts subis ${T.adTaken * 100} % mais dégâts infligés ${T.adDmg * 100} %. Ses attaques donnent du Shield.` },
    { id: 'purgatory', icon: 'erza_purgatory.webp', name: 'Purgatory Armor', description: `Ultime. À ${T.exCost} Magie : 4 pièces dévastatrices, contre ${T.exSacrifice * 100} % de ses PV max et Fragile.` },
  ],
  notes: ['Pas de choix libre d\'armure : la rotation est fixe, il faut planifier quelle armure sera active au bon tour.'],
  hooks: {
    onTurnStart(c) { gain(c, T.turnGain); },
    onHitDealt(c) { gain(c, T.hitGain); },
    onClashResult(c, _sk, won) { if (won) gain(c, T.clashGain); },
    damageDealtMod(c) {
      const a = armor(c.self);
      return a === 1 ? T.hwDmg : a === 2 ? T.feDmg : a === 3 ? T.adDmg : 0;
    },
    damageTakenMod(c) {
      const a = armor(c.self);
      return a === 2 ? T.feTaken : a === 3 ? T.adTaken : 0;
    },
  },
};
