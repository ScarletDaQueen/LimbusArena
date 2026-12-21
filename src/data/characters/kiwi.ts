import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  KIWI ARAGA — stratège en uniforme.
//  - Tour 1 : elle reste en tenue d'écolière (pas de transformation). Elle ne se bat pas : « Rally Order » donne
//    +100 % de dégâts à son allié pour ce tour.
//  - À partir du tour 2 : elle enfile l'uniforme et combat.
//  - Assist Defense (permanent) : tant que son allié est en vie, les attaques à cible unique visant l'allié sont
//    redirigées vers Kiwi, qui ne subit que 50 % des dégâts d'origine.
//  - Jauge Command (0-6) : +1 par pièce qui touche ; paie ses ordres puissants.
// =====================================================================
export const KIWI_TUNING = {
  rallyDamageUp: 10,          // Potency de Damage Up (10 % par Potency) = +100 %
  coverMod: -0.5,
  commandMax: 6,
  decreeCost: 3, grandCost: 6,
  s2Power: 1,
  decreeHaste: 2, decreePower: 2,
  grandDamageUp: 5,
  fortifyProt: 2,
  fortifyCommand: 1,
  s1Fragile: 2,
};
const T = KIWI_TUNING;

const uniform = (u: Unit): boolean => !!u.flags['uniform'];
const tgt = (c: Ctx): Unit => c.target as Unit;
const allyOf = (c: Ctx): Unit[] => c.alliesOf(c.self).filter((a) => a.alive && a.uid !== c.self.uid);

const order: SkillDef = {
  id: 'kiwi_order', name: 'Rally Order', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [], replaces: 'kiwi_s1',
  forced: (u) => !uniform(u), available: (u) => !uniform(u),
  conditionText: 'Tour 1 uniquement : Kiwi est encore en tenue d\'écolière.',
  description: `Tour 1 : Kiwi ne se transforme pas et rallie son allié : +${T.rallyDamageUp * 10} % de dégâts infligés pour ce tour. Elle couvre déjà son allié (Assist Defense).`,
  onUse(c) { c.log('Kiwi : « Allez, on y va ! » (Rally Order)', 'info', { uid: c.self.uid }); },
};
const s1: SkillDef = {
  id: 'kiwi_s1', name: 'Marching Strike', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single', available: uniform,
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'fragile', T.s1Fragile, 0, { next: true }), headText: `${T.s1Fragile} Fragile (prochain tour).` }],
  description: `Un coup d'estoc réglementaire : 2 pièces, la dernière Head inflige ${T.s1Fragile} Fragile au prochain tour. Chaque pièce qui touche donne 1 Command.`,
};
const s2: SkillDef = {
  id: 'kiwi_s2', name: 'Tactical Barrage', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 3, target: 'single', available: uniform,
  coins: [{}, {}, { onHead: (c) => { for (const a of allyOf(c)) c.addStatus(a, 'power_up', T.s2Power, 0, { next: true }); }, headText: `Allié : ${T.s2Power} Power Up (prochain tour).` }],
  description: `Une salve coordonnée : 3 pièces, la dernière Head donne ${T.s2Power} Power Up à l'allié au prochain tour. Chaque pièce qui touche donne 1 Command.`,
};
const s3: SkillDef = {
  id: 'kiwi_s3', name: 'Imperial Decree', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 4, target: 'single', available: uniform,
  coins: [{}, {}, {}],
  cost: { res: 'command', amount: T.decreeCost }, costText: `${T.decreeCost} Command`, conditionText: `Coûte ${T.decreeCost} Command.`,
  onUse(c) { for (const a of allyOf(c)) { c.addStatus(a, 'haste', T.decreeHaste, 0, { next: true }); c.addStatus(a, 'power_up', T.decreePower, 0, { next: true }); } },
  description: `Un décret tranchant : 3 pièces. L'allié gagne ${T.decreeHaste} Haste et ${T.decreePower} Power Up au prochain tour. Coûte ${T.decreeCost} Command.`,
};
const grand: SkillDef = {
  id: 'kiwi_ex', name: 'Grand Strategy', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'all', available: uniform,
  coins: [{}, {}, {}],
  cost: { res: 'command', amount: T.grandCost }, costText: `${T.grandCost} Command`, conditionText: `${T.grandCost} Command (jauge pleine).`,
  onUse(c) { for (const a of allyOf(c)) c.addStatus(a, 'damage_up', T.grandDamageUp, 0, { next: true }); },
  description: `ULTIME : frappe TOUS les adversaires (3 pièces). L'allié gagne +${T.grandDamageUp * 10} % de dégâts au prochain tour. Coûte ${T.grandCost} Command.`,
};
const fortify: SkillDef = {
  id: 'kiwi_def', name: 'Fortify', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}], available: uniform,
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.fortifyCommand} Command, et l'allié gagne ${T.fortifyProt} Protection au prochain tour.`,
  onClashWin(c) {
    c.addRes(c.self, 'command', T.fortifyCommand);
    for (const a of allyOf(c)) c.addStatus(a, 'protection', T.fortifyProt, 0, { next: true });
  },
};

export const kiwi: CharacterDef = {
  id: 'kiwi', name: 'Kiwi Araga', title: 'Commander in Disguise', franchise: 'Kiwi Araga', color: '#6fae6a',
  source: 'Création originale', official: false,
  description: "Une écolière qui cache une stratège. Au premier tour elle reste en retrait et galvanise son allié ; ensuite elle enfile l'uniforme, couvre son allié et commande le champ de bataille.",
  hp: 210, speed: [3, 6], defense: 54, offense: 52, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [order, s1, s2, s3, fortify, grand],
  resources: [
    { key: 'command', label: 'Command', max: T.commandMax, initial: 0, color: '#6fae6a', desc: `+1 par pièce qui touche. Paie Imperial Decree (${T.decreeCost}) et Grand Strategy (${T.grandCost}).` },
  ],
  passives: [
    { id: 'disguise', icon: 'disguise.webp', name: 'Schoolgirl Disguise', description: `Tour 1 : Kiwi ne se transforme pas. Elle rallie son allié (+${T.rallyDamageUp * 10} % de dégâts ce tour) puis, dès le tour 2, enfile l'uniforme.` },
    { id: 'cover', icon: 'cover.webp', name: 'Assist Defense: Cover', description: `Tant que son allié est en vie, les attaques à cible unique qui le visent sont redirigées vers Kiwi, qui ne subit que ${-T.coverMod * 100} % des dégâts d'origine.` },
    { id: 'command', icon: 'command.webp', name: 'Chain of Command', description: 'Chaque pièce qui touche donne 1 Command (max 6), qui paie ses ordres puissants.' },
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
        c.log('Kiwi enfile son uniforme de commandante !', 'ultimate', { uid: u.uid, transform: true });
      }
      if (allyOf(c).length && !u.staggered) c.addStatus(u, 'aggro', 1, 0);
    },
    onHitDealt(c) { c.addRes(c.self, 'command', 1); },
    damageTakenMod(c, attacker) { return attacker && c.self.flags['cv_' + attacker.uid] ? T.coverMod : 0; },
  },
};
