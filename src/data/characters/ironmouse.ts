import type { CharacterDef, CoinDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  IRONMOUSE — VShojo (création originale)
//  Reine démon du chaos : chaque pièce Tails alimente son Chaos, qui augmente ses dégâts.
//  Perdre ses pièces la rend plus dangereuse ; elle finit par un décret qui brûle tout le monde.
// =====================================================================
export const IRONMOUSE_TUNING = {
  chaosMax: 10, dmgPerChaos: 0.04,
  tantrumCost: 4, tantrumDmg: 0.2, tantrumSp: -6, s1Sp: -2, s2Sp: -4,
  decreeCost: 10, decreeProtect: 2,
  dodgeChaos: 2,
  spFloor: -40, spPerTurn: -5, spStep: 5, pureDmgPerStep: 0.02,
};
const T = IRONMOUSE_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
/** Pièce qui, sur Tails, nourrit le Chaos. */
const chaotic = (extra: Partial<CoinDef> = {}): CoinDef => ({ onTails: (c) => { c.addRes(c.self, 'chaos', 1); }, ...extra });

const s1: SkillDef = {
  id: 'im_s1', name: 'Squeak!', slot: 's1', sin: 'envy', kind: 'attack', damageType: 'blunt', basePower: 9, coinPower: -2, target: 'single',
  coins: [chaotic(), chaotic(), chaotic()],
  description: `Puissance haute, Coin Power négatif : chaque Head la réduit, donc Tails = mieux. 3 pièces, chaque Tails donne +1 Chaos. Perd ${-T.s1Sp} SP à l'usage.`,
  onUse(c) { c.changeSp(c.self, T.s1Sp, 'Squeak'); },
};
const s2: SkillDef = {
  id: 'im_s2', name: 'Demon Claw', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash', basePower: 12, coinPower: -3, target: 'single',
  coins: [chaotic({ onTails: (c) => { c.addRes(c.self, 'chaos', 1); c.addStatus(tgt(c), 'bleed', 2, 1); } }), chaotic({ onTails: (c) => { c.addRes(c.self, 'chaos', 1); c.addStatus(tgt(c), 'bleed', 2, 1); } }), chaotic()],
  description: `3 griffes, Coin Power négatif. Tails : +1 Chaos, et Bleed (2/1) sur les deux premières. Perd ${-T.s2Sp} SP à l'usage.`,
  onUse(c) { c.changeSp(c.self, T.s2Sp, 'Claw'); },
};
const s3: SkillDef = {
  id: 'im_s3', name: 'Mousey Tantrum', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 18, coinPower: -4, target: 'single',
  cost: { res: 'chaos', amount: T.tantrumCost }, costText: `${T.tantrumCost} Chaos`, conditionText: `${T.tantrumCost} Chaos.`,
  coins: [chaotic(), chaotic(), chaotic()],
  description: `Crise de colère : 3 pièces lourdes (Coin Power négatif), +${T.tantrumDmg * 100} % dégâts, mais ${T.tantrumSp} SP. Coûte ${T.tantrumCost} Chaos.`,
  onUse(c, sk) { sk.dmgBonus += T.tantrumDmg; c.changeSp(c.self, T.tantrumSp, 'colère'); },
};
const ex: SkillDef = {
  id: 'im_ex', name: "Demon Queen's Decree", slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'slash', basePower: 16, coinPower: -3, target: 'all',
  cost: { res: 'chaos', amount: T.decreeCost }, costText: `${T.decreeCost} Chaos`, conditionText: `${T.decreeCost} Chaos.`,
  coins: [
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 3, 2); } },
    { onHit: (c) => { c.addStatus(tgt(c), 'fragile', 1, 0, { next: true }); } },
    {}, {},
  ],
  description: `ULTIME. 4 pièces sur TOUS les ennemis : Burn (3/2) puis Fragile au prochain tour. Elle gagne Protection ${T.decreeProtect} au prochain tour. Coûte ${T.decreeCost} Chaos.`,
  onUse(c) { c.addStatus(c.self, 'protection', T.decreeProtect, 0, { next: true }); },
};
const dodge: SkillDef = {
  id: 'im_def', name: 'Skitter Away', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'blunt', basePower: 10, coinPower: -3, target: 'self', coins: [{}],
  description: `Défense (1 pièce). Si elle gagne le clash : +${T.dodgeChaos} Chaos et +5 SP.`,
  onClashWin(c) { c.addRes(c.self, 'chaos', T.dodgeChaos); c.changeSp(c.self, 5, 'Skitter'); },
};

export const ironmouse: CharacterDef = {
  id: 'ironmouse', name: 'Ironmouse', title: 'Demon Queen of Chaos', franchise: 'VShojo', color: '#b455e8',
  source: 'Création originale', official: false,
  description: "La reine démon du chaos : chaque pièce Tails nourrit son Chaos, qui amplifie ses dégâts. Plus elle rate, plus elle devient dangereuse, jusqu'à son décret qui embrase tous les ennemis.",
  spMin: T.spFloor, hp: 175, speed: [3, 6], defense: 52, offense: 60, staggerThresholds: [50],
  res: { slash: 1, pierce: 1.25, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 0.75 },
  skills: [s1, s2, s3, ex, dodge],
  resources: [{ key: 'chaos', label: 'Chaos', max: T.chaosMax, initial: 0, color: '#b455e8', desc: `+1 par pièce Tails. Dégâts +${T.dmgPerChaos * 100} %/pt. Tantrum à ${T.tantrumCost}, Decree à ${T.decreeCost}.` }],
  passives: [
    { id: 'tails', icon: 'ironmouse_tails.webp', name: 'Tails Queen', description: `Personnage Tails : perd ${-T.spPerTurn} SP par tour (plancher ${T.spFloor}, jamais de Panic). Chaque tranche de ${T.spStep} SP perdus (SP sous 0) donne +${T.pureDmgPerStep * 100} % de dégâts purs.` },
    { id: 'chaos', icon: 'ironmouse_chaos.webp', name: 'Chaos', description: `Chaque pièce Tails donne +1 Chaos (max ${T.chaosMax}). Dégâts +${T.dmgPerChaos * 100} % par Chaos.` },
  ],
  notes: ['Elle est fragile et très dépendante de la chance des pièces : un Chaos élevé la rend redoutable.'],
  hooks: {
    onTurnStart: (c) => { c.changeSp(c.self, T.spPerTurn, 'Tails'); },
    damageDealtMod: (c) => T.dmgPerChaos * c.getRes(c.self, 'chaos') + T.pureDmgPerStep * Math.floor(Math.max(0, -c.self.sp) / T.spStep),
  },
};
