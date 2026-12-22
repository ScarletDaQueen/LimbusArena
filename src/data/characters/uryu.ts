import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  URYU ISHIDA — Bleach, dernier Quincy. Archer précis : il rassemble du Reishi,
//  tire à distance, et libère sa réserve en pluie de lumière.
//  - Reishi (0-10) : +1 au début du tour, +1 par Clash gagné. À 5+ : +1 Coin Power sur toutes ses pièces.
//  - Ses flèches ignorent la garde : Fragile appliqué par ses coups perforants.
// =====================================================================
export const URYU_TUNING = {
  reishiMax: 10,
  turnGain: 1, clashGain: 1,
  boostAt: 5, boostPower: 1,
  s1Fragile: 1,
  s2Rupture: 2, s2RuptureCount: 1,
  seeleCost: 3, seeleBleed: 2, seeleBleedCount: 2,
  rainCost: 8, rainFragile: 2,
  hirenGain: 2, hirenHaste: 1,
  ancestorBelow: 0.4, ancestorGain: 2,
};
const T = URYU_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;

const s1: SkillDef = {
  id: 'uryu_s1', name: 'Ginrei Kojaku', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'fragile', T.s1Fragile, 0, { next: true }), headText: `${T.s1Fragile} Fragile (prochain tour).` }],
  description: `Une flèche de Reishi : 2 pièces perforantes, la dernière Head inflige ${T.s1Fragile} Fragile au prochain tour.`,
};
const s2: SkillDef = {
  id: 'uryu_s2', name: 'Heilig Pfeil', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.s2Rupture, T.s2RuptureCount), headText: `${T.s2Rupture} Rupture / ${T.s2RuptureCount} Count.` }],
  description: `La flèche sacrée : 3 pièces perforantes, la dernière Head inflige ${T.s2Rupture} Rupture.`,
};
const s3: SkillDef = {
  id: 'uryu_s3', name: 'Seele Schneider', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.seeleBleed, T.seeleBleedCount), headText: `${T.seeleBleed} Bleed / ${T.seeleBleedCount} Count.` }],
  cost: { res: 'reishi', amount: T.seeleCost }, costText: `${T.seeleCost} Reishi`, conditionText: `Coûte ${T.seeleCost} Reishi.`,
  description: `Les lames spirituelles : 4 pièces tranchantes, la dernière Head inflige ${T.seeleBleed} Bleed (${T.seeleBleedCount} Count). Coûte ${T.seeleCost} Reishi.`,
};
const rain: SkillDef = {
  id: 'uryu_ex', name: 'Licht Regen', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'all',
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'fragile', T.rainFragile, 0, { next: true }), headText: `${T.rainFragile} Fragile (prochain tour).` }],
  cost: { res: 'reishi', amount: T.rainCost }, costText: `${T.rainCost} Reishi`, conditionText: `${T.rainCost} Reishi.`,
  description: `ULTIME : une pluie de lumière frappe TOUS les adversaires (4 pièces perforantes), la dernière Head inflige ${T.rainFragile} Fragile au prochain tour. Coûte ${T.rainCost} Reishi.`,
};
const hirenkyaku: SkillDef = {
  id: 'uryu_def', name: 'Hirenkyaku', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Pas de Quincy (1 pièce, Coin Power 5). Esquive réussie : +${T.hirenGain} Reishi et ${T.hirenHaste} Haste au prochain tour.`,
  onClashWin(c) {
    c.addRes(c.self, 'reishi', T.hirenGain);
    c.addStatus(c.self, 'haste', T.hirenHaste, 0, { next: true });
  },
};

export const uryu: CharacterDef = {
  id: 'uryu', name: 'Uryu Ishida', title: 'Last Quincy', franchise: 'Bleach', color: '#6fb6ff',
  source: 'Bleach (adaptation)', official: false,
  description: "Le dernier Quincy. Il rassemble le Reishi tour après tour, tire à distance et déchaîne sa réserve en une pluie de lumière.",
  hp: 195, speed: [3, 6], defense: 50, offense: 58, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [s1, s2, s3, hirenkyaku, rain],
  resources: [
    { key: 'reishi', label: 'Reishi', max: T.reishiMax, initial: 0, color: '#6fb6ff', counter: true, desc: `+${T.turnGain} au début du tour, +${T.clashGain} par Clash gagné. À ${T.boostAt}+ : +${T.boostPower} Coin Power. Paie Seele Schneider (${T.seeleCost}) et Licht Regen (${T.rainCost}).` },
  ],
  passives: [
    { id: 'gather', icon: 'gather.webp', name: 'Reishi Gathering', description: `+${T.turnGain} Reishi au début de chaque tour, +${T.clashGain} en gagnant un Clash.` },
    { id: 'focus', icon: 'focus.webp', name: 'Quincy Precision', description: `À ${T.boostAt} Reishi ou plus : +${T.boostPower} Coin Power sur toutes ses pièces.` },
    { id: 'last', icon: 'last.webp', name: 'Pride of the Last Quincy', description: `Sous ${T.ancestorBelow * 100} % de PV : +${T.ancestorGain} Reishi supplémentaires par tour.` },
  ],
  notes: ["Plus il attend, plus il frappe fort : le Reishi se gagne seul, mais les compétences lourdes le consomment."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, 'reishi', T.turnGain);
      if (u.hp < u.maxHp * T.ancestorBelow) c.addRes(u, 'reishi', T.ancestorGain);
    },
    onClashResult(c, _sk, won) { if (won) c.addRes(c.self, 'reishi', T.clashGain); },
    coinPowerMod(c) { return (c.self.res['reishi'] ?? 0) >= T.boostAt ? T.boostPower : 0; },
  },
};
