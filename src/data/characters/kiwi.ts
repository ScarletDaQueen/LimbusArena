import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  KIWI ARAGA (« Leopard ») — Gushing over Magical Girls.
//  - Tour 1 : elle reste en tenue d'écolière (pas de transformation). Elle ne se bat pas : « Rally Order » donne
//    +100 % de dégâts à son allié pour ce tour.
//  - À partir du tour 2 : Trans-Magia, elle enfile l'uniforme militaire (traits de léopard) et ouvre le feu.
//  - Assist Defense (permanent) : tant que son allié est en vie, les attaques à cible unique visant l'allié sont
//    redirigées vers Kiwi, qui ne subit que 50 % des dégâts d'origine.
//  - Forme 1 (écolière, tour 1) : clashe moins fort (-2 Coin Power en Clash) mais galvanise ses alliés.
//  - Forme 2 (Leopard, dès le tour 2) : regagne un peu de SP chaque tour, frappe fort ; Grenade Toss et Rocket Barrage touchent TOUS les ennemis.
// =====================================================================
export const KIWI_TUNING = {
  rallyDamageUp: 10,          // Potency de Damage Up (10 % par Potency) = +100 %
  coverMod: -0.5,
  schoolClash: -2, rallyClash: 1,
  spRegen: 3, strahlSp: 15,
  s1Rupture: 2, s1RuptureCount: 1,
  s2Burn: 3, s2BurnCount: 2,
  rocketBurn: 3, rocketTremor: 3,
  strahlRupture: 3,
  leapProt: 2,
  leopardHaste: 1,
};
const T = KIWI_TUNING;

const uniform = (u: Unit): boolean => !!u.flags['uniform'];
const tgt = (c: Ctx): Unit => c.target as Unit;
const allyOf = (c: Ctx): Unit[] => c.alliesOf(c.self).filter((a) => a.alive && a.uid !== c.self.uid);

const order: SkillDef = {
  id: 'kiwi_order', name: 'Rally Order', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [], replaces: 'kiwi_s1',
  available: (u) => !uniform(u),
  conditionText: "Tour 1 uniquement : Kiwi est encore en tenue d'écolière.",
  description: `Tour 1 : Kiwi ne se transforme pas et rallie son allié : +${T.rallyDamageUp * 10} % de dégâts infligés et +${T.rallyClash} Clash Power pour ce tour. Elle couvre déjà son allié (Assist Defense). Forme écolière : -${-T.schoolClash} Coin Power en Clash.`,
  onUse(c) { c.log('Kiwi : « Allez, on y va ! » (Rally Order)', 'info', { uid: c.self.uid }); },
};
const s1: SkillDef = {
  id: 'kiwi_s1', name: 'AK Burst', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single', available: uniform,
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.s1Rupture, T.s1RuptureCount), headText: `${T.s1Rupture} Rupture / ${T.s1RuptureCount} Count.` }],
  description: `Une rafale d'AK-47 : 3 pièces perforantes, la dernière Head inflige ${T.s1Rupture} Rupture. `,
};
const s2: SkillDef = {
  id: 'kiwi_s2', name: 'Grenade Toss', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'all', available: uniform,
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'burn', T.s2Burn, T.s2BurnCount), headText: `${T.s2Burn} Burn / ${T.s2BurnCount} Count.` }],
  description: `Une grenade qui explose en zone : frappe TOUS les adversaires (2 pièces contondantes), la dernière Head inflige ${T.s2Burn} Burn (${T.s2BurnCount} Count).`,
};
const s3: SkillDef = {
  id: 'kiwi_s3', name: 'Rocket Barrage', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'all', available: uniform,
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'burn', T.rocketBurn, 1), headText: `${T.rocketBurn} Burn.` }, { onHead: (c) => c.addStatus(tgt(c), 'tremor', T.rocketTremor, 1), headText: `${T.rocketTremor} Tremor.` }],
  description: `Un barrage de lance-roquettes sur TOUS les adversaires : 3 pièces. 2e Head : ${T.rocketBurn} Burn, 3e Head : ${T.rocketTremor} Tremor.`,
};
const strahl: SkillDef = {
  id: 'kiwi_ex', name: 'Obliteration Beam Strahl', slot: 'ex', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'all',
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.strahlRupture, 1), headText: `${T.strahlRupture} Rupture.` }],
  available: (u) => uniform(u) && u.sp >= T.strahlSp,
  conditionText: `Nécessite ${T.strahlSp} SP ou plus ; consomme ${T.strahlSp} SP.`,
  afterAttack(c) { c.changeSp(c.self, -T.strahlSp, 'Beam Strahl'); },
  description: `ULTIME : le rayon d'énergie des griffes d'acier change de direction et frappe TOUS les adversaires (4 pièces perforantes, la dernière Head inflige ${T.strahlRupture} Rupture). Nécessite ${T.strahlSp} SP et les consomme.`,
};
const leap: SkillDef = {
  id: 'kiwi_def', name: 'Leopard Leap', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Un bond de léopard (1 pièce, Coin Power 5). Esquive réussie : l'allié gagne ${T.leapProt} Protection au prochain tour.`,
  onClashWin(c) {
    for (const a of allyOf(c)) c.addStatus(a, 'protection', T.leapProt, 0, { next: true });
  },
};

export const kiwi: CharacterDef = {
  id: 'kiwi', name: 'Kiwi Araga', title: 'Leopard of Enormita', franchise: 'Gushing over Magical Girls', color: '#6fae6a',
  source: 'Gushing over Magical Girls (adaptation)', official: false,
  description: "Une écolière qui cache une soldate d'Enormita. Forme 1 (écolière) : elle clashe moins fort mais galvanise son allié. Forme 2 (Leopard) : elle regagne du SP, frappe fort, ses grenades et roquettes touchent tout le monde. Elle couvre son allié en prenant ses coups.",
  hp: 210, speed: [3, 6], defense: 54, offense: 52, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [order, s1, s2, s3, leap, strahl],
  resources: [],
  passives: [
    { id: 'disguise', icon: 'disguise.webp', name: 'Schoolgirl Disguise', description: `Tour 1 : Kiwi ne se transforme pas. Elle rallie son allié (+${T.rallyDamageUp * 10} % de dégâts ce tour) puis, dès le tour 2, Trans-Magia : elle enfile l'uniforme.` },
    { id: 'cover', icon: 'cover.webp', name: 'Assist Defense: Cover', description: `Tant que son allié est en vie, les attaques à cible unique qui le visent sont redirigées vers Kiwi, qui ne subit que ${-T.coverMod * 100} % des dégâts d'origine.` },
    { id: 'command', icon: 'command.webp', name: 'Explosive Arsenal', description: 'Forme Leopard : Grenade Toss et Rocket Barrage frappent tous les adversaires.' },
    { id: 'leopard', icon: 'cover.webp', name: 'Black Leopard', description: `En uniforme : +${T.leopardHaste} Haste et +${T.spRegen} SP à chaque tour (instincts de léopard). En écolière : -${-T.schoolClash} Coin Power en Clash.` },
  ],
  notes: ['Tour 1 : Rally Order (ou défense). Forme écolière : -2 Coin Power en Clash.', "Sans allié en vie, la couverture n'a aucun effet."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      for (const k of Object.keys(u.flags)) if (k.startsWith('cv_')) delete u.flags[k];
      const t = Number(u.flags['kt'] ?? 0) + 1;
      c.setFlag(u, 'kt', t);
      if (t === 1) {
        for (const a of allyOf(c)) { c.addStatus(a, 'damage_up', T.rallyDamageUp, 0); c.addStatus(a, 'clash_power_up', T.rallyClash, 0); }
      } else if (!uniform(u)) {
        c.setFlag(u, 'uniform', true);
        c.log('Trans-Magia ! Kiwi enfile son uniforme de Leopard !', 'ultimate', { uid: u.uid, transform: true });
      }
      if (uniform(u)) { c.addStatus(u, 'haste', T.leopardHaste, 0); c.changeSp(u, T.spRegen, 'Black Leopard'); }
      if (allyOf(c).length && !u.staggered) c.addStatus(u, 'aggro', 1, 0);
    },
    coinPowerMod(c, _sk, _coin, isClash) { return isClash && !uniform(c.self) ? T.schoolClash : 0; },
    damageTakenMod(c, attacker) { return attacker && c.self.flags['cv_' + attacker.uid] ? T.coverMod : 0; },
  },
};
