import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  KIWI ARAGA (« Leopard ») — Gushing over Magical Girls.
//  - Tour 1 : elle reste en tenue d'écolière (pas de transformation). Elle ne se bat pas : « Rally Order » donne
//    +100 % de dégâts à son allié pour ce tour.
//  - À partir du tour 2 : Trans-Magia, elle enfile l'uniforme militaire (traits de léopard) et ouvre le feu.
//  - Assist Defense (permanent) : tant que son allié est en vie, les attaques à cible unique visant l'allié sont
//    redirigées vers Kiwi, qui ne subit que 50 % des dégâts d'origine.
//  - Jauge Ammo (0-6) : +1 par pièce qui touche ; paie ses armes lourdes (roquettes, Obliteration Beam Strahl).
// =====================================================================
export const KIWI_TUNING = {
  rallyDamageUp: 10,          // Potency de Damage Up (10 % par Potency) = +100 %
  coverMod: -0.5,
  ammoMax: 6,
  rocketCost: 3, strahlCost: 6,
  s1Rupture: 2, s1RuptureCount: 1,
  s2Burn: 3, s2BurnCount: 2,
  rocketBurn: 3, rocketTremor: 3,
  strahlRupture: 3,
  leapAmmo: 1, leapProt: 2,
  leopardHaste: 1,
};
const T = KIWI_TUNING;

const uniform = (u: Unit): boolean => !!u.flags['uniform'];
const tgt = (c: Ctx): Unit => c.target as Unit;
const allyOf = (c: Ctx): Unit[] => c.alliesOf(c.self).filter((a) => a.alive && a.uid !== c.self.uid);

const order: SkillDef = {
  id: 'kiwi_order', name: 'Rally Order', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [], replaces: 'kiwi_s1',
  forced: (u) => !uniform(u), available: (u) => !uniform(u),
  conditionText: "Tour 1 uniquement : Kiwi est encore en tenue d'écolière.",
  description: `Tour 1 : Kiwi ne se transforme pas et rallie son allié : +${T.rallyDamageUp * 10} % de dégâts infligés pour ce tour. Elle couvre déjà son allié (Assist Defense).`,
  onUse(c) { c.log('Kiwi : « Allez, on y va ! » (Rally Order)', 'info', { uid: c.self.uid }); },
};
const s1: SkillDef = {
  id: 'kiwi_s1', name: 'AK Burst', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single', available: uniform,
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.s1Rupture, T.s1RuptureCount), headText: `${T.s1Rupture} Rupture / ${T.s1RuptureCount} Count.` }],
  description: `Une rafale d'AK-47 : 3 pièces perforantes, la dernière Head inflige ${T.s1Rupture} Rupture. Chaque pièce qui touche donne 1 Ammo.`,
};
const s2: SkillDef = {
  id: 'kiwi_s2', name: 'Grenade Toss', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'single', available: uniform,
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'burn', T.s2Burn, T.s2BurnCount), headText: `${T.s2Burn} Burn / ${T.s2BurnCount} Count.` }],
  description: `Une grenade explosive : 2 pièces contondantes, la dernière Head inflige ${T.s2Burn} Burn (${T.s2BurnCount} Count). Chaque pièce qui touche donne 1 Ammo.`,
};
const s3: SkillDef = {
  id: 'kiwi_s3', name: 'Rocket Barrage', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 4, target: 'single', available: uniform,
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'burn', T.rocketBurn, 1), headText: `${T.rocketBurn} Burn.` }, { onHead: (c) => c.addStatus(tgt(c), 'tremor', T.rocketTremor, 1), headText: `${T.rocketTremor} Tremor.` }],
  cost: { res: 'ammo', amount: T.rocketCost }, costText: `${T.rocketCost} Ammo`, conditionText: `Coûte ${T.rocketCost} Ammo.`,
  description: `Un barrage de lance-roquettes : 3 pièces. 2e Head : ${T.rocketBurn} Burn, 3e Head : ${T.rocketTremor} Tremor. Coûte ${T.rocketCost} Ammo.`,
};
const strahl: SkillDef = {
  id: 'kiwi_ex', name: 'Obliteration Beam Strahl', slot: 'ex', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'all', available: uniform,
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.strahlRupture, 1), headText: `${T.strahlRupture} Rupture.` }],
  cost: { res: 'ammo', amount: T.strahlCost }, costText: `${T.strahlCost} Ammo`, conditionText: `${T.strahlCost} Ammo (jauge pleine).`,
  description: `ULTIME : le rayon d'énergie des griffes d'acier change de direction et frappe TOUS les adversaires (4 pièces perforantes, la dernière Head inflige ${T.strahlRupture} Rupture). Coûte ${T.strahlCost} Ammo.`,
};
const leap: SkillDef = {
  id: 'kiwi_def', name: 'Leopard Leap', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}], available: uniform,
  conditionText: 'Défense.',
  description: `Un bond de léopard (1 pièce, Coin Power 5). Esquive réussie : +${T.leapAmmo} Ammo, et l'allié gagne ${T.leapProt} Protection au prochain tour.`,
  onClashWin(c) {
    c.addRes(c.self, 'ammo', T.leapAmmo);
    for (const a of allyOf(c)) c.addStatus(a, 'protection', T.leapProt, 0, { next: true });
  },
};

export const kiwi: CharacterDef = {
  id: 'kiwi', name: 'Kiwi Araga', title: 'Leopard of Enormeeta', franchise: 'Gushing over Magical Girls', color: '#6fae6a',
  source: 'Gushing over Magical Girls (adaptation)', official: false,
  description: "Une écolière qui cache une soldate d'Enormeeta. Au premier tour elle reste en retrait et galvanise son allié ; ensuite Trans-Magia : uniforme militaire, arsenal d'armes à feu et Obliteration Beam Strahl. Elle couvre son allié en prenant ses coups.",
  hp: 210, speed: [3, 6], defense: 54, offense: 52, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [order, s1, s2, s3, leap, strahl],
  resources: [
    { key: 'ammo', label: 'Ammo', max: T.ammoMax, initial: 0, color: '#d9a441', counter: true, bullets: true, desc: `+1 par pièce qui touche. Paie Rocket Barrage (${T.rocketCost}) et Obliteration Beam Strahl (${T.strahlCost}).` },
  ],
  passives: [
    { id: 'disguise', icon: 'disguise.webp', name: 'Schoolgirl Disguise', description: `Tour 1 : Kiwi ne se transforme pas. Elle rallie son allié (+${T.rallyDamageUp * 10} % de dégâts ce tour) puis, dès le tour 2, Trans-Magia : elle enfile l'uniforme.` },
    { id: 'cover', icon: 'cover.webp', name: 'Assist Defense: Cover', description: `Tant que son allié est en vie, les attaques à cible unique qui le visent sont redirigées vers Kiwi, qui ne subit que ${-T.coverMod * 100} % des dégâts d'origine.` },
    { id: 'command', icon: 'command.webp', name: 'Arsenal', description: 'Chaque pièce qui touche donne 1 Ammo (max 6), qui paie ses armes lourdes.' },
    { id: 'leopard', icon: 'cover.webp', name: 'Black Leopard', description: `En uniforme : +${T.leopardHaste} Haste à chaque tour (instincts de léopard).` },
  ],
  notes: ['Kiwi ne peut agir que par « Rally Order » au tour 1.', "Sans allié en vie, la couverture n'a aucun effet."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      for (const k of Object.keys(u.flags)) if (k.startsWith('cv_')) delete u.flags[k];
      const t = Number(u.flags['kt'] ?? 0) + 1;
      c.setFlag(u, 'kt', t);
      if (t === 1) {
        for (const a of allyOf(c)) c.addStatus(a, 'damage_up', T.rallyDamageUp, 0);
      } else if (!uniform(u)) {
        c.setFlag(u, 'uniform', true);
        c.log('Trans-Magia ! Kiwi enfile son uniforme de Leopard !', 'ultimate', { uid: u.uid, transform: true });
      }
      if (uniform(u)) c.addStatus(u, 'haste', T.leopardHaste, 0);
      if (allyOf(c).length && !u.staggered) c.addStatus(u, 'aggro', 1, 0);
    },
    onHitDealt(c) { c.addRes(c.self, 'ammo', 1); },
    damageTakenMod(c, attacker) { return attacker && c.self.flags['cv_' + attacker.uid] ? T.coverMod : 0; },
  },
};
