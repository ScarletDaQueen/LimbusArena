import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  YUNO — Black Clover, élu de l'esprit du vent Sylph.
//  - Gale (Charge de vent, 0-8) : +1 par pièce qui touche. À partir de 4 Gale : +1 Coin Power.
//  - Rising Zephyr remplace Gale Cross à 4 Gale ; Wind Cutter coûte 3 Gale ; Zephyr's Tempest coûte 8 Gale.
//  - Spirit Dive (passif) : sous 50 % PV, +1 Haste et +2 Clash Power par tour.
// =====================================================================
export const YUNO_TUNING = {
  galeMax: 8, galeBonusAt: 4, galeCoin: 1,
  risingCost: 2, cutterCost: 3, tempestCost: 8,
  cutterBleed: 2, cutterBleedCount: 2,
  risingFragile: 2,
  tempestHaste: 1, tempestEvery: 3,
  barrierGale: 2, barrierHaste: 1,
  diveHaste: 1, diveClash: 2, diveBelow: 0.5,
  breathGale: 1, breathClashGale: 1,
  killGale: 3, killHeal: 0.1,
  guardAt: 6, guardMod: -0.15,
  windStaggerGale: 3, windStaggerHaste: 2,
  tailPowerAt: 4, tailDefAt: 8,
};
const T = YUNO_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const low = (u: Unit): boolean => u.hp < u.maxHp * T.diveBelow;

const s1: SkillDef = {
  id: 'yuno_s1', name: 'Wind Jab', slot: 's1', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single', coins: [{}, {}],
  description: 'Un coup de poing léger porté par le vent : 2 pièces. Chaque pièce qui touche donne 1 Gale.',
};
const s2: SkillDef = {
  id: 'yuno_s2', name: 'Gale Cross', slot: 's2', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 3, target: 'single', coins: [{}, {}, {}],
  description: 'Un bond et un coup de poing : 3 pièces. Chaque pièce qui touche donne 1 Gale.',
};
const rising: SkillDef = {
  id: 'yuno_s22', name: 'Rising Zephyr', slot: 's2', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 4, target: 'single', replaces: 'yuno_s2',
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'fragile', T.risingFragile, 0, { next: true }), headText: `${T.risingFragile} Fragile (prochain tour).` }],
  available: (u) => (u.res['gale'] ?? 0) >= T.galeBonusAt,
  cost: { res: 'gale', amount: T.risingCost }, costText: `${T.risingCost} Gale`,
  conditionText: `Remplace Gale Cross à ${T.galeBonusAt} Gale ou plus.`,
  description: `Un uppercut propulsé par le vent : 3 pièces, la dernière Head inflige ${T.risingFragile} Fragile au prochain tour. Coûte ${T.risingCost} Gale.`,
};
const cutter: SkillDef = {
  id: 'yuno_s3', name: "Sylph's Wind Cutter", slot: 's3', sin: 'gluttony', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 3, target: 'single',
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.cutterBleed, T.cutterBleedCount), headText: `${T.cutterBleed} Bleed / ${T.cutterBleedCount} Count.` }],
  cost: { res: 'gale', amount: T.cutterCost }, costText: `${T.cutterCost} Gale`,
  conditionText: `Coûte ${T.cutterCost} Gale.`,
  description: `Des lames de vent invoquées par Sylph : 3 pièces tranchantes, la dernière Head inflige ${T.cutterBleed} Bleed (${T.cutterBleedCount} Count). Coûte ${T.cutterCost} Gale.`,
};
const tempest: SkillDef = {
  id: 'yuno_ex', name: "Spirit Dive: Zephyr's Tempest", slot: 'ex', sin: 'gluttony', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 3, target: 'all', coins: [{}, {}, {}, {}],
  cost: { res: 'gale', amount: T.tempestCost }, costText: `${T.tempestCost} Gale`,
  conditionText: `${T.tempestCost} Gale (jauge pleine).`,
  onUse(c) { c.addStatus(c.self, 'haste', T.tempestHaste, 0, { next: true }); },
  description: `ULTIME : une tempête verte frappe TOUS les adversaires (4 pièces tranchantes). Pendant l'ultime, seulement 1 Gale tous les ${T.tempestEvery} coups. Coûte ${T.tempestCost} Gale. Haste ${T.tempestHaste} au prochain tour.`,
};
const barrier: SkillDef = {
  id: 'yuno_def', name: 'Wind Barrier', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.barrierGale} Gale et ${T.barrierHaste} Haste au prochain tour.`,
  onClashWin(c) {
    c.addRes(c.self, 'gale', T.barrierGale);
    c.addStatus(c.self, 'haste', T.barrierHaste, 0, { next: true });
  },
};

export const yuno: CharacterDef = {
  id: 'yuno', name: 'Yuno', title: "Wind Spirit Sylph's Chosen", franchise: 'Black Clover', color: '#58c27d',
  source: 'Création originale', official: false,
  description: "L'élu de l'esprit du vent Sylph. Chaque coup nourrit sa jauge Gale : plus elle monte, plus ses attaques deviennent tranchantes, jusqu'à la tempête qui balaie tout le champ de bataille.",
  hp: 220, speed: [4, 7], defense: 52, offense: 58, staggerThresholds: [50],
  res: { slash: 1, pierce: 0.25, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 0.75, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, rising, cutter, barrier, tempest],
  resources: [
    { key: 'gale', label: 'Gale', max: T.galeMax, initial: 0, color: '#58c27d', desc: `+1 par pièce qui touche. À ${T.galeBonusAt}+ : +${T.galeCoin} Coin Power. Sert de coût à Rising Zephyr, Wind Cutter et Tempest.` },
  ],
  passives: [
    { id: 'gale', name: 'Gale Charge', icon: 'gale.webp', description: `Chaque pièce qui touche donne 1 Gale (max ${T.galeMax}). À ${T.galeBonusAt} Gale ou plus : +${T.galeCoin} Coin Power.` },
    { id: 'breath', name: "Sylph's Breath", icon: 'breath.webp', description: `+${T.breathGale} Gale au début de chaque tour, et +${T.breathClashGale} Gale à chaque Clash gagné.` },
    { id: 'zone', name: 'Mana Zone', icon: 'zone.webp', description: `Quand Yuno tue un ennemi : +${T.killGale} Gale et soigne ${T.killHeal * 100} % de ses PV max.` },
    { id: 'wguard', name: 'Wind Guard', icon: 'wguard.webp', description: `À ${T.guardAt} Gale ou plus : dégâts subis ${T.guardMod * 100} %.` },
    { id: 'second', name: 'Second Wind', icon: 'second.webp', description: `Quand Yuno est mis en Stagger : +${T.windStaggerGale} Gale et ${T.windStaggerHaste} Haste au prochain tour.` },
    { id: 'tail', name: 'Tailwind', icon: 'tail.webp', description: `Début de tour : à ${T.tailPowerAt} Gale, +1 Power Up ; à ${T.tailDefAt} Gale, +1 Defense Level Up en plus.` },
    { id: 'dive', name: 'Spirit Dive', icon: 'dive.webp', description: `Sous ${T.diveBelow * 100} % de PV : +${T.diveHaste} Haste et +${T.diveClash} Clash Power à chaque tour.` },
  ],
  notes: ['Rising Zephyr remplace Gale Cross dès 4 Gale.', "Wind Barrier : une esquive réussie recharge la jauge Gale."],
  hooks: {
    onTurnStart(c) {
      const g = c.self.res['gale'] ?? 0;
      c.addRes(c.self, 'gale', T.breathGale);
      if (g >= T.tailPowerAt) c.addStatus(c.self, 'power_up', 1, 0);
      if (g >= T.tailDefAt) c.addStatus(c.self, 'defense_level_up', 1, 0);
      if (!low(c.self)) return;
      c.addStatus(c.self, 'haste', T.diveHaste, 0);
      c.addStatus(c.self, 'clash_power_up', T.diveClash, 0);
    },
    onHitDealt(c, _a, _v, sk) {
      if (sk.def.slot !== 'ex') { c.addRes(c.self, 'gale', 1); return; }
      // Pendant l'ultime : 1 Gale tous les 2 coups seulement.
      const k = Number(c.self.flags['exHits'] ?? 0) + 1;
      c.self.flags['exHits'] = k;
      if (k % T.tempestEvery === 0) c.addRes(c.self, 'gale', 1);
    },
    onClashResult(c, sk, won) { if (won && sk.def.slot !== 'ex') c.addRes(c.self, 'gale', T.breathClashGale); },
    onKill(c) { c.addRes(c.self, 'gale', T.killGale); c.heal(c.self, Math.round(c.self.maxHp * T.killHeal)); },
    damageTakenMod(c) { return (c.self.res['gale'] ?? 0) >= T.guardAt ? T.guardMod : 0; },
    onStagger(c) {
      c.addRes(c.self, 'gale', T.windStaggerGale);
      c.addStatus(c.self, 'haste', T.windStaggerHaste, 0, { next: true });
    },
    coinPowerMod(c) { return (c.self.res['gale'] ?? 0) >= T.galeBonusAt ? T.galeCoin : 0; },
  },
};
