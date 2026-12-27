import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  JEANNE ALTER — Fate/Grand Order, Avenger « La Sorcière du Dragon ».
//  - Rancœur (0-20) : +2 quand elle encaisse un coup, +1 par coup sur une cible en Burn, +1 par tour.
//    Chaque point augmente ses dégâts ; les compétences puissantes la dépensent.
//  - Burn à chaque coup (les flammes de la vengeance), Vengeance : renvoie du Burn à qui la frappe.
// =====================================================================
export const JA_TUNING = {
  hateMax: 20, hateTurn: 1, hateHurt: 2, hateHit: 1,
  dmgPerHate: 0.02,           // +2 % de dégâts par point de Rancœur
  s1Burn: 1, s2Burn: 2, s3Burn: 2, exBurn: 3,
  s3Cost: 6, exCost: 14,
  s2Bleed: 1,
  defBurn: 3, defHate: 2,
  avengerBelow: 0.5, avengerClash: 2,
  thornBurn: 1,
};
const T = JA_TUNING;

const hate = (u: Unit): number => u.res['hate'] ?? 0;
const burning = (u: Unit): boolean => (u.statuses['burn']?.potency ?? 0) > 0 || (u.statuses['burn']?.count ?? 0) > 0;
const inf = (c: Ctx, id: string, p: number, k: number): void => { if (c.target?.alive) c.addStatus(c.target, id, p, k); };
const ignite = (p: number, k = 1) => (c: Ctx): void => inf(c, 'burn', p, k);

const s1: SkillDef = {
  id: 'ja_s1', name: 'Flag of Hatred', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{ onHit: ignite(T.s1Burn) }, { onHit: ignite(T.s1Burn) }],
  description: `Un coup d'étendard noir : 2 pièces, chaque pièce qui touche inflige ${T.s1Burn} Burn (1 Count).`,
};
const s2: SkillDef = {
  id: 'ja_s2', name: 'Flames of Resentment', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 3, target: 'single',
  coins: [
    { onHit: ignite(T.s2Burn) },
    { onHit: ignite(T.s2Burn), onHead: (c) => inf(c, 'bleed', T.s2Bleed, 1), headText: `Bleed ${T.s2Bleed}` },
    { onHit: ignite(T.s2Burn) },
  ],
  description: `Trois entailles embrasées : chaque pièce qui touche inflige ${T.s2Burn} Burn (1 Count). La 2e pièce, sur Face, inflige aussi ${T.s2Bleed} Bleed.`,
};
const s3: SkillDef = {
  id: 'ja_s3', name: 'Crimson Dragon Revenge', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 6, coinPower: 3, target: 'single',
  coins: [{ onHit: ignite(T.s3Burn) }, { onHit: ignite(T.s3Burn) }, { onHit: ignite(T.s3Burn) }, { onHit: ignite(T.s3Burn, 2), headText: `Burn ${T.s3Burn} (2 Count)` }],
  cost: { res: 'hate', amount: T.s3Cost }, costText: `${T.s3Cost} Rancœur`, conditionText: `Coûte ${T.s3Cost} Rancœur.`,
  description: `Le dragon plonge : 4 pièces, chaque pièce qui touche inflige ${T.s3Burn} Burn. Coûte ${T.s3Cost} Rancœur.`,
};
const ex: SkillDef = {
  id: 'ja_ex', name: 'La Pucelle : Flames of Vengeance', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'all',
  coins: [{ onHit: ignite(T.exBurn, 2) }, { onHit: ignite(T.exBurn, 2) }, { onHit: ignite(T.exBurn, 2) }, { onHit: ignite(T.exBurn, 2) }],
  cost: { res: 'hate', amount: T.exCost }, costText: `${T.exCost} Rancœur`, conditionText: `${T.exCost} Rancœur.`,
  description: `ULTIME : un brasier noir engloutit TOUS les adversaires (4 pièces), chaque pièce qui touche inflige ${T.exBurn} Burn (2 Count). Coûte ${T.exCost} Rancœur.`,
};
const guard: SkillDef = {
  id: 'ja_def', name: "Dragon Witch's Counter", slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.defHate} Rancœur et l'attaquant prend ${T.defBurn} Burn (1 Count).`,
  onClashWin(c) {
    c.addRes(c.self, 'hate', T.defHate);
    const a = c.target; if (a && a.alive) c.addStatus(a, 'burn', T.defBurn, 1);
  },
};

export const jeannealter: CharacterDef = {
  id: 'jeannealter', name: 'Jeanne Alter', title: 'La Sorcière du Dragon', franchise: 'Fate/Grand Order', color: '#5b1f6e',
  source: 'Fate/Grand Order (adaptation)', official: false,
  description: "L'Avenger née de la haine. Plus elle encaisse, plus sa Rancœur grandit, et ses flammes noires consument tout.",
  hp: 220, speed: [3, 6], defense: 50, offense: 60, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 0.75, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, guard, ex],
  resources: [
    { key: 'hate', label: 'Rancœur', max: T.hateMax, initial: 0, color: '#7a2a9a', counter: true, desc: `+${T.hateHurt} quand elle encaisse un coup, +${T.hateHit} par coup sur une cible en Burn, +${T.hateTurn} par tour. Chaque point : +${T.dmgPerHate * 100} % de dégâts. Paie Crimson Dragon Revenge (${T.s3Cost}) et Flames of Vengeance (${T.exCost}).` },
  ],
  passives: [
    { id: 'avenger', name: 'Avenger', description: `Sous ${T.avengerBelow * 100} % de PV : +${T.avengerClash} Clash Power à chaque tour.` },
    { id: 'hatred', name: 'Born of Hatred', description: `+${T.hateTurn} Rancœur par tour, +${T.hateHurt} quand elle encaisse un coup, +${T.hateHit} par coup sur une cible en Burn. +${T.dmgPerHate * 100} % de dégâts par point de Rancœur.` },
    { id: 'thorn', name: 'Flames of Vengeance', description: `Quand elle encaisse un coup, l'attaquant prend ${T.thornBurn} Burn (1 Count).` },
  ],
  notes: ['Sa Rancœur augmente ses dégâts.', 'Elle renvoie du Burn à qui la frappe.'],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, 'hate', T.hateTurn);
      if (u.hp < u.maxHp * T.avengerBelow) c.addStatus(u, 'clash_power_up', T.avengerClash, 0);
    },
    onDamaged(c, _amount, attacker) {
      c.addRes(c.self, 'hate', T.hateHurt);
      if (attacker && attacker.alive) c.addStatus(attacker, 'burn', T.thornBurn, 1);
    },
    onHitDealt(c, _a, victim, sk) { if (!sk.def.cost && burning(victim)) c.addRes(c.self, 'hate', T.hateHit); },
    damageDealtMod(c) { return hate(c.self) * T.dmgPerHate; },
  },
};
