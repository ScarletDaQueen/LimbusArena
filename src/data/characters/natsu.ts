import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  NATSU DRAGNEEL — Fairy Tail, Fire Dragon Slayer.
//  - IMMUNISÉ au Burn : il ne peut jamais en recevoir.
//  - Dragon Flame (0-10) : +1 par coup sur une cible en Burn, +1 en début de tour si une unité brûle (il « mange » le feu).
//  - Chaque pièce qui touche inflige du Burn ; le Burn infligé grandit avec la Dragon Flame.
// =====================================================================
export const NATSU_TUNING = {
  flameMax: 10,
  eatGain: 1, eatHeal: 0.03,
  burnBonusPer: 6,             // +1 Potency de Burn par tranche de Flame
  vsBurnDmg: 0.08,
  s1Burn: 1, s1Count: 1,
  s2Burn: 2, s2Count: 1,
  s3Burn: 2, s3Count: 1, s3Cost: 3,
  exBurn: 3, exCount: 2, exCost: 8,
  guardBurn: 2, guardCount: 1, guardFlame: 2,
  forceBelow: 0.4, forceClash: 2, forcePower: 1,
};
const T = NATSU_TUNING;

const tgt = (c: Ctx): Unit => c.target as Unit;
const flame = (u: Unit): number => u.res['flame'] ?? 0;
const bonus = (u: Unit): number => Math.floor(flame(u) / T.burnBonusPer);
const burning = (u: Unit): boolean => (u.statuses['burn']?.potency ?? 0) > 0 || (u.statuses['burn']?.count ?? 0) > 0;
const ignite = (p: number, n: number) => (c: Ctx): void => { c.addStatus(tgt(c), 'burn', p + bonus(c.self), n); };

const s1: SkillDef = {
  id: 'natsu_s1', name: "Fire Dragon's Iron Fist", slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single', coins: [{ onHit: ignite(T.s1Burn, T.s1Count) }, { onHit: ignite(T.s1Burn, T.s1Count) }],
  description: `Un poing enflammé : 2 pièces, chaque pièce qui touche inflige ${T.s1Burn} Burn (${T.s1Count} Count).`,
};
const s2: SkillDef = {
  id: 'natsu_s2', name: "Fire Dragon's Claw", slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 3, target: 'single', coins: [{ onHit: ignite(T.s2Burn, T.s2Count) }, { onHit: ignite(T.s2Burn, T.s2Count) }, { onHit: ignite(T.s2Burn, T.s2Count) }],
  description: `Un uppercut enflammé : 3 pièces, chaque pièce qui touche inflige ${T.s2Burn} Burn (${T.s2Count} Count).`,
};
const s3: SkillDef = {
  id: 'natsu_s3', name: "Fire Dragon's Flame Elbow", slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 3, target: 'single',
  coins: [{ onHit: ignite(T.s3Burn, T.s3Count) }, { onHit: ignite(T.s3Burn, T.s3Count) }, { onHit: ignite(T.s3Burn, T.s3Count) }, { onHit: ignite(T.s3Burn, T.s3Count) }],
  cost: { res: 'flame', amount: T.s3Cost }, costText: `${T.s3Cost} Flame`, conditionText: `Coûte ${T.s3Cost} Flame.`,
  description: `Une série de coups de pied enflammés : 4 pièces, chaque pièce qui touche inflige ${T.s3Burn} Burn (${T.s3Count} Count). Coûte ${T.s3Cost} Flame.`,
};
const ex: SkillDef = {
  id: 'natsu_ex', name: "Fire Dragon's Secret Art: Crimson Lotus", slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 4, target: 'all',
  coins: [{ onHit: ignite(T.exBurn, T.exCount) }, { onHit: ignite(T.exBurn, T.exCount) }, { onHit: ignite(T.exBurn, T.exCount) }, { onHit: ignite(T.exBurn, T.exCount) }],
  cost: { res: 'flame', amount: T.exCost }, costText: `${T.exCost} Flame`, conditionText: `${T.exCost} Flame.`,
  description: `ULTIME : une tornade de flammes frappe TOUS les adversaires (4 pièces), chaque pièce qui touche inflige ${T.exBurn} Burn (${T.exCount} Count). Coûte ${T.exCost} Flame.`,
};
const guard: SkillDef = {
  id: 'natsu_def', name: "Fire Dragon's Roar Guard", slot: 'def', sin: 'pride', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.guardFlame} Flame, et l'attaquant prend ${T.guardBurn} Burn (${T.guardCount} Count).`,
  onClashWin(c) {
    c.addRes(c.self, 'flame', T.guardFlame);
    const a = c.target; if (a && a.alive) c.addStatus(a, 'burn', T.guardBurn + bonus(c.self), T.guardCount);
  },
};

export const natsu: CharacterDef = {
  id: 'natsu', name: 'Natsu Dragneel', title: 'Fire Dragon Slayer', franchise: 'Fairy Tail', color: '#ff7a2a',
  source: 'Fairy Tail (adaptation)', official: false,
  description: "Le Dragon Slayer du feu de Fairy Tail. Immunisé au Burn, il en inflige à chaque coup et se nourrit des flammes du champ de bataille.",
  hp: 215, speed: [3, 6], defense: 50, offense: 62, staggerThresholds: [50],
  res: { slash: 1, pierce: 2, blunt: 0.25 },
  sinRes: { wrath: 0.75, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  immune: ['burn'],
  skills: [s1, s2, s3, guard, ex],
  resources: [
    { key: 'flame', label: 'Flame', max: T.flameMax, initial: 0, color: '#ff7a2a', counter: true, desc: `+1 par coup sur une cible en Burn, +${T.eatGain} au début du tour si une unité brûle. Chaque ${T.burnBonusPer} Flame : +1 Potency de Burn infligé. Paie Flame Elbow (${T.s3Cost}) et Crimson Lotus (${T.exCost}).` },
  ],
  passives: [
    { id: 'immune', icon: 'immune.webp', name: 'Fire Dragon Slayer', description: 'Immunisé au Burn : Natsu ne peut jamais être brûlé.' },
    { id: 'eat', icon: 'eat.webp', name: 'Eat Fire', description: `Au début du tour, si une unité est en Burn : +${T.eatGain} Flame et soigne ${T.eatHeal * 100} % de ses PV max.` },
    { id: 'stoke', icon: 'stoke.webp', name: 'Rising Flames', description: `+1 Flame par coup sur une cible en Burn. Tous les ${T.burnBonusPer} Flame : +1 Potency de Burn infligé. +${T.vsBurnDmg * 100} % de dégâts contre une cible en Burn.` },
    { id: 'force', icon: 'force.webp', name: 'Dragon Force', description: `Sous ${T.forceBelow * 100} % de PV : +${T.forceClash} Clash Power et +${T.forcePower} Power Up à chaque tour.` },
  ],
  notes: ['Immunisé au Burn, il ne subit jamais celui des autres.', "Plus sa Flame est haute, plus son Burn est fort."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      if (c.enemiesOf(u).concat(c.alliesOf(u)).some((x) => x.alive && burning(x))) {
        c.addRes(u, 'flame', T.eatGain);
        c.heal(u, Math.round(u.maxHp * T.eatHeal));
      }
      if (u.hp < u.maxHp * T.forceBelow) {
        c.addStatus(u, 'clash_power_up', T.forceClash, 0);
        c.addStatus(u, 'power_up', T.forcePower, 0);
      }
    },
    // Pas de gain de Flame pendant une attaque qui en consomme (sinon elle se « rembourse » toute seule).
    onHitDealt(c, _a, victim, sk) { if (!sk.def.cost && burning(victim)) c.addRes(c.self, 'flame', 1); },
    damageDealtMod(c, victim) { return burning(victim) ? T.vsBurnDmg : 0; },
  },
};
