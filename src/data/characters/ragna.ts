import type { CharacterDef, Ctx, SkillDef } from '../../engine/types';

// =====================================================================
//  RAGNA — Silverine Battle Arts. Agressif, risqué, gros dégâts mono-cible.
//  Création originale inspirée de Ragna Crimson. Équilibrage : RAGNA_TUNING.
// =====================================================================
export const RAGNA_TUNING = {
  silverineMax: 10,
  /** Dégâts +X par point de Silverine détenu. */
  dmgPerSilverine: 0.02,
  /** Ragna subit toujours plus de dégâts (pas de défense). */
  takenMod: 0.1,
  s2HpCost: 0.03,
  s3SpCost: 5,
  overdriveCost: 6,
  overdriveHpCost: 0.05,
  exCost: 10,
  exSpCost: 8,
  exRecoilHp: 0.09,
  exLostClashHp: 0.06,
  exClash: 3,
  exDmg: 0.35,
  /** Remise de Stagger : Silverine requise / perdue. */
  recoverAt: 5, recoverLoss: 3,
  /** Silverine Aura (alliés, début de tour). */
  auraCost: 1, auraClash: 2, auraDmg: 1,
};
const T = RAGNA_TUNING;

const s1: SkillDef = {
  id: 'rg_s1', name: 'Crimson Slash', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', coins: [{}, {}],
  description: '2 Coins. Entaille rapide, sans risque. Touche = 1 Silverine (1 fois par compétence).',
};

const s2: SkillDef = {
  id: 'rg_s2', name: 'Silverine Edge', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'single', coins: [{}, {}, {}],
  description: `3 Coins lourds. Frénésie : perd ${T.s2HpCost * 100} % PV max (le Shield l'absorbe) mais +20 % dégâts.`,
  costText: `${T.s2HpCost * 100} % PV max`,
  conditionText: 'Nécessite assez de PV pour le coût.',
  available: (u) => u.hp > Math.round(u.maxHp * T.s2HpCost) + 5,
  onUse(c, sk) {
    const a = Math.max(1, Math.round(c.self.maxHp * T.s2HpCost));
    c.log(`Ragna se blesse lui-même (${a} PV) pour frapper plus fort.`, 'info', { uid: c.self.uid, sacrifice: a });
    c.damageFixed(c.self, a, null, 'Frénésie');
    sk.dmgBonus += 0.2;
  },
};

const s3: SkillDef = {
  id: 'rg_s3', name: 'Dragon Slayer Cleave', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 5, target: 'single', coins: [{}, {}, {}],
  description: `3 Coins, gros dégâts mono-cible. Coût : -${T.s3SpCost} SP et Fragile 1 au prochain tour.`,
  costText: `${T.s3SpCost} SP, Fragile`,
  onUse(c) {
    c.changeSp(c.self, -T.s3SpCost, 'Frénésie');
    c.addStatus(c.self, 'fragile', 1, 0, { next: true });
  },
};

const s32: SkillDef = {
  id: 'rg_s3_2', name: 'Silverine : Blazing Overdrive', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 7, coinPower: 6, target: 'single', coins: [{}, {}, {}, {}], replaces: 'rg_s3',
  cost: { res: 'silverine', amount: T.overdriveCost },
  description: `Remplace Dragon Slayer Cleave à ${T.overdriveCost}+ Silverine. 4 Coins, Clash +2, +30 % dégâts. Coût : ${T.overdriveCost} Silverine et ${T.overdriveHpCost * 100} % PV max après l'attaque.`,
  conditionText: `${T.overdriveCost} Silverine.`,
  costText: `${T.overdriveCost} Silverine + ${T.overdriveHpCost * 100} % PV`,
  onUse(_c, sk) {
    sk.clashPower += 2;
    sk.dmgBonus += 0.3;
  },
  afterAttack(c) {
    const a = Math.max(1, Math.round(c.self.maxHp * T.overdriveHpCost));
    c.log(`Overdrive : Ragna perd ${a} PV.`, 'info', { uid: c.self.uid });
    c.damageFixed(c.self, a, null, 'Overdrive', { ignoreShield: true });
  },
};

function recoil(c: Ctx): void {
  c.log('Ragna a tout donné : RECOIL ! (Fragile, Bind, perte de PV)', 'info', { uid: c.self.uid });
  c.damageFixed(c.self, Math.round(c.self.maxHp * T.exRecoilHp), null, 'Recoil', { ignoreShield: true });
  c.addStatus(c.self, 'fragile', 3, 0, { next: true });
  c.addStatus(c.self, 'bind', 2, 0, { next: true });
}

const ex: SkillDef = {
  id: 'rg_ex', name: 'Crimson Dragon Slayer', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 8, coinPower: 6, target: 'single', coins: [{}, {}, {}, {}, {}],
  cost: { res: 'silverine', amount: T.exCost },
  description: `ULTIME. 5 Coins, Clash +${T.exClash}, +${T.exDmg * 100} % dégâts, coût -${T.exSpCost} SP. Si la cible survit : RECOIL (${T.exRecoilHp * 100} % PV max, Fragile 3, Bind 2). Si Ragna perd le Clash : -${T.exLostClashHp * 100} % PV max et Silverine perdue.`,
  conditionText: `${T.exCost} Silverine.`,
  costText: `${T.exCost} Silverine`,
  onUse(c, sk) {
    sk.clashPower += T.exClash;
    sk.dmgBonus += T.exDmg;
    c.changeSp(c.self, -T.exSpCost, 'Silverine Overload');
  },
  onClashLose(c) {
    c.log('Le Clash est perdu : le contrecoup frappe Ragna !', 'info', { uid: c.self.uid });
    c.damageFixed(c.self, Math.round(c.self.maxHp * T.exLostClashHp), null, 'Overreach', { ignoreShield: true });
  },
  afterAttack(c) {
    if (c.target && c.target.alive) recoil(c);
  },
};

const aura: SkillDef = {
  id: 'rg_aura', name: 'Silverine Aura', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  available: () => false,
  cost: { res: 'silverine', amount: T.auraCost },
  conditionText: `Automatique, début de tour. ${T.auraCost} Silverine.`,
  costText: `${T.auraCost} Silverine`,
  description: `S'active tout seul au début du tour, en plus de la défense (nécessite un allié en vie). Coûte ${T.auraCost} Silverine : tes alliés gagnent ${T.auraClash} Clash Power Up et ${T.auraDmg} Damage Up pour ce tour.`,
};

const parry: SkillDef = {
  id: 'rg_def', name: 'Silverine Parry', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 6, target: 'self', coins: [{}],
  description: "Parade (1 Coin). Si elle réussit : +1 Silverine et +3 SP.",
  onClashWin(c) { c.addRes(c.self, 'silverine', 1); c.changeSp(c.self, 3, 'parade'); },
};

export const ragna: CharacterDef = {
  id: 'ragna', name: 'Ragna', title: 'Crimson Dragon Slayer', franchise: 'Ragna Crimson', color: '#7d1233',
  source: 'Création originale (inspirée de Ragna Crimson)', official: false,
  description: "Chasseur de dragons : ses coups chargent la Silverine, qui amplifie ses dégâts. Il n'a aucune défense — chaque compétence lourde se paie en PV, SP ou vulnérabilité.",
  hp: 240, speed: [4, 7], defense: 56, offense: 63, staggerThresholds: [50],
  res: { slash: 1, pierce: 1, blunt: 1.25 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1.25, pride: 1, envy: 0.75 },
  skills: [s1, s2, s3, s32, ex, aura, parry],
  resources: [{ key: 'silverine', label: 'Silverine', max: T.silverineMax, initial: 0, color: '#c8d3e6', desc: 'Amplifie les dégâts (+2 %/pt). 6 = Overdrive, 10 = Crimson Dragon Slayer.' }],
  passives: [
    { id: 'silverine', icon: 'ragna_silverine.webp', name: 'Silverine Battle Arts', description: `+1 Silverine à la 1re touche de chaque compétence, +2 en gagnant un Clash, +1 en étant blessé. Dégâts +${T.dmgPerSilverine * 100} % par Silverine.` },
    { id: 'recover', icon: 'ragna_recover.webp', name: 'Silverine Resolve', description: `Quand Ragna est mis en Stagger avec ${T.recoverAt}+ Silverine : il se relève aussitôt, puis perd ${T.recoverLoss} Silverine.` },
    { id: 'aura', icon: 'ragna_aura.webp', name: 'Silverine Aura', description: `Au début du tour, s'il a ${T.auraCost}+ Silverine et un allié en vie : −${T.auraCost} Silverine, les alliés gagnent ${T.auraClash} Clash Power Up et ${T.auraDmg} Damage Up ce tour.` },
    { id: 'reckless', icon: 'ragna_reckless.webp', name: 'Reckless', description: `Dégâts subis +${T.takenMod * 100} % en permanence. Aucune compétence défensive.` },
  ],
  notes: ["L'ultime exige 10 Silverine : se préparer expose à la contre-attaque, et le rater est sévèrement puni."],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      if (u.staggered || c.getRes(u, 'silverine') < T.auraCost) return;
      const allies = c.alliesOf(u).filter((a) => a.alive && a.uid !== u.uid);
      if (!allies.length) return;
      c.addRes(u, 'silverine', -T.auraCost);
      for (const a of allies) {
        c.addStatus(a, 'clash_power_up', T.auraClash, 0);
        c.addStatus(a, 'damage_up', T.auraDmg, 0);
      }
      c.log('Silverine Aura : Ragna galvanise ses alliés !', 'info', { uid: u.uid, skill: 'rg_aura' });
    },
    onStagger(c) {
      const u = c.self;
      if (c.getRes(u, 'silverine') < T.recoverAt) return;
      u.staggered = false;
      u.staggerLeft = 0;
      c.addRes(u, 'silverine', -T.recoverLoss);
      c.log(`Ragna se relève (Silverine Resolve) : −${T.recoverLoss} Silverine.`, 'ultimate', { uid: u.uid });
    },
    damageDealtMod: (c) => T.dmgPerSilverine * c.getRes(c.self, 'silverine'),
    damageTakenMod: () => T.takenMod,
    onHitDealt(c, _a, _v, sk) {
      if (!sk.temp['gain']) {
        sk.temp['gain'] = 1;
        c.addRes(c.self, 'silverine', 1);
      }
    },
    onClashResult(c, _sk, won) {
      if (won) c.addRes(c.self, 'silverine', 2);
    },
    onDamaged(c, _amount, attacker) {
      if (attacker) c.addRes(c.self, 'silverine', 1);
    },
  },
};
