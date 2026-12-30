import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  KASANE TETO — UTAU / Vocaloid (création originale)
//  Bagarreuse au pain : elle accumule du Pain, le dépense pour se soigner et lancer l'Exécution
//  (EXECUTION CLAP), qui écrase les ennemis déjà Stagger.
// =====================================================================
export const TETO_TUNING = {
  breadMax: 8, breadStart: 2, breadPerTurn: 1,
  chimeraCost: 3, chimeraHeal: 0.12,
  clapCost: 8, clapDmg: 0.25, clapStaggerBonus: 0.3,
  guardShield: 15, guardBread: 2,
};
const T = TETO_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;

const s1: SkillDef = {
  id: 'teto_s1', name: 'Baguette Smash', slot: 's1', sin: 'gluttony', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { onHit: (c) => { c.addRes(c.self, 'bread', 1); } }],
  description: 'Un coup de baguette. 2 pièces ; la 2e touche rend 1 Pain.',
};
const s2: SkillDef = {
  id: 'teto_s2', name: 'Drill Rush', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'pierce', basePower: 4, coinPower: 4, target: 'single',
  coins: [{}, { onHit: (c) => { c.addStatus(tgt(c), 'rupture', 2, 1); } }, { onHit: (c) => { c.addStatus(tgt(c), 'rupture', 2, 1); } }],
  description: 'Ses couettes en vrille transpercent : 3 pièces, les 2 dernières appliquent Rupture (2/1).',
};
const s3: SkillDef = {
  id: 'teto_s3', name: 'Chimera Bread', slot: 's3', sin: 'gluttony', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 4, target: 'single',
  cost: { res: 'bread', amount: T.chimeraCost }, costText: `${T.chimeraCost} Pain`, conditionText: `${T.chimeraCost} Pain.`,
  coins: [{}, {}],
  description: `Elle croque son pain chimère : soigne ${T.chimeraHeal * 100} % de ses PV max puis frappe (2 pièces). Coûte ${T.chimeraCost} Pain.`,
  onUse(c) { c.heal(c.self, Math.round(c.self.maxHp * T.chimeraHeal)); },
};
const ex: SkillDef = {
  id: 'teto_ex', name: 'Execution Clap', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 6, coinPower: 6, target: 'all',
  cost: { res: 'bread', amount: T.clapCost }, costText: `${T.clapCost} Pain`, conditionText: `${T.clapCost} Pain.`,
  coins: [{}, {}, {}],
  description: `ULTIME. Frappe TOUS les ennemis (3 pièces), +${T.clapDmg * 100} % dégâts, et +${T.clapStaggerBonus * 100} % contre les ennemis Stagger. Coûte ${T.clapCost} Pain.`,
  onUse(_c, sk) { sk.dmgBonus += T.clapDmg; },
};
const guard: SkillDef = {
  id: 'teto_def', name: 'Territory Guard', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'blunt', basePower: 3, coinPower: 5, target: 'self', coins: [{}],
  description: `Défense (1 pièce) : gagne un Shield de ${T.guardShield} PV. Si elle gagne le clash : +${T.guardBread} Pain.`,
  onUse(c) { c.addStatus(c.self, 'shield', T.guardShield, 0); },
  onClashWin(c) { c.addRes(c.self, 'bread', T.guardBread); },
};

export const teto: CharacterDef = {
  id: 'teto', name: 'Kasane Teto', title: 'Chimera Drill Queen', franchise: 'UTAU / Vocaloid', color: '#d1263a',
  source: 'Création originale', official: false,
  description: "Une bagarreuse au pain : elle accumule du Pain, se soigne avec son pain chimère et déclenche EXECUTION CLAP, un ultime qui écrase tous les ennemis — surtout ceux déjà Stagger.",
  hp: 200, speed: [3, 6], defense: 58, offense: 61, staggerThresholds: [50],
  res: { slash: 2, pierce: 0.25, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 0.75, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, ex, guard],
  resources: [{ key: 'bread', label: 'Pain', max: T.breadMax, initial: T.breadStart, color: '#e0a14a', desc: `+${T.breadPerTurn} par tour. Soin à ${T.chimeraCost}, Execution Clap à ${T.clapCost}.` }],
  passives: [
    { id: 'bread', icon: 'teto_bread.webp', name: 'Boulangère de combat', description: `+${T.breadPerTurn} Pain par tour (max ${T.breadMax}).` },
    { id: 'execute', icon: 'teto_execute.webp', name: 'Verdict', description: `Execution Clap inflige +${T.clapStaggerBonus * 100} % aux ennemis Stagger.` },
  ],
  notes: ['Teto doit tenir assez de tours pour remplir son Pain : l\'ultime n\'arrive pas avant plusieurs tours.'],
  hooks: {
    onTurnStart(c) { c.addRes(c.self, 'bread', T.breadPerTurn); },
    damageDealtMod(c, victim, sk) { return sk.def.id === 'teto_ex' && victim.staggered ? T.clapStaggerBonus : 0; },
  },
};
