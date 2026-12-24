import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  JOSUKE HIGASHIKATA — JoJo Part 4 (Diamond is Unbreakable) + CRAZY DIAMOND.
//  • DORA (0-10)      : +1 par coup porté (hors compétences payantes). 5 : DORA DORA DORA ! 8 : Finale.
//  • RESTORATION      : Crazy Diamond soigne et « restaure » ses ALLIÉS (jamais Josuke lui-même !).
//                       Remplace Fusion Trap quand un allié est blessé.
//  • POMPADOUR PRIDE  : Rage 0-3. +1 à chaque coup subi, 3 à la mort d'un allié. +10 % dégâts par Rage, +1 Coin Power à 2+.
// =====================================================================
export const JOSUKE_TUNING = {
  doraMax: 10, doraStart: 2,
  s1Dora: 1,
  s2Rupture: 2, s2RuptureCount: 1,
  doraCost: 5, doraBind: 1,
  fusionBind: 2, fusionParalyze: 1,
  healPct: 0.3, healLowPct: 0.15, healBelow: 0.8, restoreProtect: 2, restoreCooldown: 3,
  exCost: 8, exHeal: 0.1, exBind: 1,
  defProtect: 2, defDora: 1,
  rageMax: 3, rageDmg: 0.1, rageCoinAt: 2, rageCoin: 1, rageOnAllyDeath: 3,
};
const T = JOSUKE_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const damagedAlly = (u: Unit, s: { units: Unit[] }): Unit | undefined =>
  s.units.find((a) => a.team === u.team && a.uid !== u.uid && a.alive && (a.hp < a.maxHp * T.healBelow || a.staggered));

const s1: SkillDef = {
  id: 'jos_s1', name: 'Crazy Diamond: Punch', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single', coins: [{}, {}, {}],
  description: `Crazy Diamond frappe : 3 pièces contondantes. Chaque pièce qui touche donne ${T.s1Dora} Dora.`,
};
const debris: SkillDef = {
  id: 'jos_s2', name: 'Debris Shot', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.s2Rupture, T.s2RuptureCount), headText: `${T.s2Rupture} Rupture / ${T.s2RuptureCount} Count.` }],
  description: `Des débris restaurés en projectile (le tir du doigt de Crazy Diamond) : 2 pièces perforantes, la dernière Head inflige ${T.s2Rupture} Rupture.`,
};
const dora: SkillDef = {
  id: 'jos_s22', name: 'DORA DORA DORA!', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single', replaces: 'jos_s2', allAtOnce: true,
  available: (u) => (u.res['dora'] ?? 0) >= T.doraCost,
  cost: { res: 'dora', amount: T.doraCost }, costText: `${T.doraCost} Dora`,
  coins: [{}, {}, {}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bind', T.doraBind, 0, { next: true }), headText: `${T.doraBind} Bind (prochain tour).` }],
  conditionText: `Remplace Debris Shot à ${T.doraCost} Dora.`,
  description: `La pluie de poings : 6 pièces contondantes, la dernière Head inflige ${T.doraBind} Bind. Coûte ${T.doraCost} Dora.`,
};
const fusion: SkillDef = {
  id: 'jos_s3', name: 'Fusion Trap', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, { onHead: (c) => { c.addStatus(tgt(c), 'bind', T.fusionBind, 0, { next: true }); c.addStatus(tgt(c), 'paralyze', T.fusionParalyze, 0, { next: true }); }, headText: `${T.fusionBind} Bind et ${T.fusionParalyze} Paralyze (prochain tour).` }],
  description: `Restaurer en frappant : l'ennemi est soudé à l'environnement. 2 pièces contondantes, la dernière Head inflige ${T.fusionBind} Bind et ${T.fusionParalyze} Paralyze.`,
};
const restore: SkillDef = {
  id: 'jos_s33', name: 'Restoration', slot: 's3', sin: 'lust', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [], replaces: 'jos_s3',
  available: (u, s) => !!damagedAlly(u, s) && n(u, 'restoreCd') <= 0,
  conditionText: 'Remplace Fusion Trap quand un allié est blessé ou en Stagger.',
  description: `Crazy Diamond restaure un ALLIÉ blessé : ${T.healPct * 100} % de ses PV max (+${T.healLowPct * 100} % s'il est en Stagger), retire Bleed/Burn/Rupture/Sinking/Tremor et le sort du Stagger. Josuke ne peut pas se soigner lui-même. Recharge ${T.restoreCooldown} tours.`,
  onUse(c) {
    const u = c.self; const a = damagedAlly(u, c.state);
    if (!a) return;
    const low = a.staggered ? T.healLowPct : 0;
    c.heal(a, Math.round(a.maxHp * (T.healPct + low)));
    for (const id of ['bleed', 'burn', 'rupture', 'sinking', 'tremor']) c.clearStatus(a, id);
    if (a.staggered) { a.staggered = false; a.staggerLeft = 0; }
    c.addStatus(a, 'protection', T.restoreProtect, 0, { next: true });
    u.flags['restoreCd'] = T.restoreCooldown;
    c.log(`Crazy Diamond restaure ${c.def(a).name} ! (Josuke ne peut pas se soigner lui-même.)`, 'info', { uid: u.uid });
  },
};
const finale: SkillDef = {
  id: 'jos_ex', name: 'Crazy Diamond: DORARARARARA!', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 7, coinPower: 5, target: 'single',
  coins: [{}, {}, {}, {}, {}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bind', T.exBind, 0, { next: true }), headText: `${T.exBind} Bind (prochain tour).` }],
  cost: { res: 'dora', amount: T.exCost }, costText: `${T.exCost} Dora`, conditionText: `${T.exCost} Dora.`,
  afterAttack(c) {
    for (const a of c.alliesOf(c.self)) if (a.alive && a.uid !== c.self.uid) c.heal(a, Math.round(a.maxHp * T.exHeal));
  },
  description: `ULTIME : le rush complet de Crazy Diamond s'abat sur UN adversaire (8 pièces contondantes, bien plus puissant), la dernière Head inflige ${T.exBind} Bind. Restaure ${T.exHeal * 100} % des PV de ses alliés. Coûte ${T.exCost} Dora.`,
};
const guard: SkillDef = {
  id: 'jos_def', name: 'Crazy Diamond: Guard', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}], conditionText: 'Défense.',
  description: `Crazy Diamond pare (1 pièce, Coin Power 5). Parade réussie : +${T.defDora} Dora et ${T.defProtect} Protection (prochain tour), comme un mur de béton restauré.`,
  onClashWin(c) { c.addRes(c.self, 'dora', T.defDora); c.addStatus(c.self, 'protection', T.defProtect, 0, { next: true }); },
};

export const josuke: CharacterDef = {
  id: 'josuke', name: 'Josuke Higashikata', title: 'Crazy Diamond', franchise: 'JoJo (Part 4)', color: '#6b8cff',
  source: "JoJo's Bizarre Adventure : Diamond is Unbreakable (adaptation)", official: false,
  description: "Le lycéen au pompadour et son Stand Crazy Diamond : un rush dévastateur, et le pouvoir de restaurer ses alliés. Ne parlez jamais de ses cheveux.",
  hp: 200, speed: [3, 6], defense: 52, offense: 56, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 0.85 },
  sinRes: { wrath: 0.75, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, debris, dora, fusion, restore, finale, guard],
  resources: [
    { key: 'dora', label: 'Dora', max: T.doraMax, initial: T.doraStart, color: '#6b8cff', counter: true, desc: `+${T.s1Dora} par coup porté. ${T.doraCost} : DORA DORA DORA. ${T.exCost} : Finale.` },
  ],
  passives: [
    { id: 'cd', icon: 'cd.webp', name: 'Crazy Diamond', description: `Chaque coup porté (hors compétence payante) donne ${T.s1Dora} Dora.` },
    { id: 'restoration', icon: 'restoration.webp', name: 'Restoration', description: "Crazy Diamond restaure ses alliés (PV, statuts, Stagger) mais jamais son utilisateur." },
    { id: 'pomp', icon: 'pomp.webp', name: 'Pompadour Pride', description: `+1 Rage par coup subi (max ${T.rageMax}), ${T.rageOnAllyDeath} si un allié tombe. +${T.rageDmg * 100} % de dégâts par Rage, +${T.rageCoin} Coin Power à ${T.rageCoinAt}+. -1 Rage par tour.` },
    { id: 'wall', icon: 'wall.webp', name: 'Concrete Wall', description: `Une parade réussie donne ${T.defProtect} Protection et ${T.defDora} Dora.` },
  ],
  notes: ["Josuke ne peut pas se soigner : toute guérison cible son allié.", "Sprites : Josuke au repos, Crazy Diamond à l'attaque."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      if (n(u, 'rage') > 0) u.flags['rage'] = n(u, 'rage') - 1;
      if (n(u, 'restoreCd') > 0) u.flags['restoreCd'] = n(u, 'restoreCd') - 1;
    },
    onDamaged(c, amount) {
      if (amount > 0) c.self.flags['rage'] = Math.min(T.rageMax, n(c.self, 'rage') + 1);
    },
    onAnyDeath(c, dead) {
      if (dead.team === c.self.team && dead.uid !== c.self.uid) {
        c.self.flags['rage'] = T.rageOnAllyDeath;
        c.log('« Qui a osé... » Josuke entre dans une rage noire.', 'info', { uid: c.self.uid });
      }
    },
    onHitDealt(c, _a, _v, sk) { if (!sk.def.cost && sk.def.target !== 'self') c.addRes(c.self, 'dora', T.s1Dora); },
    damageDealtMod(c) { return n(c.self, 'rage') * T.rageDmg; },
    coinPowerMod(c) { return n(c.self, 'rage') >= T.rageCoinAt ? T.rageCoin : 0; },
  },
};
