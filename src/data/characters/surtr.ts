import type { CharacterDef, Ctx, SkillDef, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  SURTR — sacrifice de HP, Flame, ultime « Twilight ».
//  Création originale inspirée d'Arknights. Équilibrage : SURTR_TUNING.
// =====================================================================
export const SURTR_TUNING = {
  s2Sacrifice: 0.04,
  s3Sacrifice: 0.06,
  exSacrifice: 0.08,
  /** Bonus de dégâts max = missingHpScale × % de PV manquants (plafonné). */
  missingHpScale: 0.5,
  missingHpCap: 0.4,
  flameCost: 10,
  /** Twilight : PV minimum (en %) pour le lancer. */
  exMinHpPct: 0.5,
  twilightTurns: 2,
  twilightDrain: 0.06,
  twilightClash: 3,
  twilightCoin: 2,
  twilightDmg: 0.35,
  twilightTakenMod: 0.3,
  burnoutBind: 3,
  burnoutFragile: 2,
};
const T = SURTR_TUNING;

const hasTwilight = (u: Unit) => !!u.statuses['surtr_twilight'];
const sacrificeAmount = (u: Unit, pct: number) => Math.max(1, Math.round(u.maxHp * pct));
const canPay = (u: Unit, pct: number) => u.hp > sacrificeAmount(u, pct) + 5;

function sacrifice(c: Ctx, pct: number): void {
  const amount = sacrificeAmount(c.self, pct);
  c.log(`Surtr sacrifie ${amount} PV : sa flamme s'embrase.`, 'info', { uid: c.self.uid, sacrifice: amount });
  c.damageFixed(c.self, amount, null, 'Sacrifice', { ignoreShield: true, noStagger: true });
}

const burn = (c: Ctx, p: number, n: number) => {
  if (c.target) c.addStatus(c.target, 'burn', p, n);
};

const twilightStatus: StatusDef = {
  id: 'surtr_twilight', name: 'Twilight', kind: 'buff', usesPotency: true, usesCount: true, maxPotency: 1, maxCount: T.twilightTurns,
  desc: `Puissance extrême (Coin +${T.twilightCoin}, Clash +${T.twilightClash}, dégâts +${T.twilightDmg * 100} %) mais dégâts subis +${T.twilightTakenMod * 100} % et perte de ${T.twilightDrain * 100} % PV max à chaque fin de tour. À la fin : Burnout (Bind, Fragile).`,
  onTurnEnd(c, owner) {
    const drain = sacrificeAmount(owner, T.twilightDrain);
    c.log(`Twilight consume ${drain} PV de Surtr.`, 'info', { uid: owner.uid, drain });
    c.damageFixed(owner, drain, null, 'Twilight', { ignoreShield: true, noStagger: true });
    if (!owner.alive) return;
    c.removeStatus(owner, 'surtr_twilight', 0, 1);
    if (!owner.statuses['surtr_twilight']) {
      c.addStatus(owner, 'bind', T.burnoutBind, 0, { next: true });
      c.addStatus(owner, 'fragile', T.burnoutFragile, 0, { next: true });
      c.log('Twilight s’éteint : BURNOUT (Bind et Fragile au prochain tour).', 'transform', { uid: owner.uid, twilight: false });
    }
  },
};

const s1: SkillDef = {
  id: 'surtr_s1', name: 'Lævateinn : Cinder Cut', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 4, target: 'single',
  coins: [
    { headText: '+1 Flame', onHead: (c) => void c.addRes(c.self, 'flame', 1) },
    { headText: 'Burn 2/2', onHit: (c) => burn(c, 2, 2) },
  ],
  description: "2 Coins. Coup d'épée enflammé : Head du coin 1 = +1 Flame, coup du coin 2 = Burn 2/2. Aucun sacrifice.",
};

const s2: SkillDef = {
  id: 'surtr_s2', name: 'Flame Lance', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [{}, {}, { headText: 'Burn 2/2', onHit: (c) => burn(c, 2, 2) }],
  description: `3 Coins. Sacrifice ${T.s2Sacrifice * 100} % PV max : Final Power +1 et +20 % dégâts. Le dernier coin inflige Burn 2/2.`,
  conditionText: `Nécessite assez de PV pour le sacrifice (${T.s2Sacrifice * 100} % PV max).`,
  costText: `${T.s2Sacrifice * 100} % PV max`,
  available: (u) => canPay(u, T.s2Sacrifice),
  onUse(c, sk) {
    sacrifice(c, T.s2Sacrifice);
    sk.finalPower += 1;
    sk.dmgBonus += 0.2;
  },
};

const s3: SkillDef = {
  id: 'surtr_s3', name: 'Crimson Sovereign', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [{}, {}, {}, { headText: 'Burn 3/3 et +2 Flame', onHead(c) { burn(c, 3, 3); c.addRes(c.self, 'flame', 2); } }],
  description: `4 Coins. Sacrifice ${T.s3Sacrifice * 100} % PV max : Clash +1 et +25 % dégâts. Le dernier coin (Head) : Burn 3/3 et +2 Flame.`,
  conditionText: `Nécessite assez de PV pour le sacrifice (${T.s3Sacrifice * 100} % PV max).`,
  costText: `${T.s3Sacrifice * 100} % PV max`,
  available: (u) => canPay(u, T.s3Sacrifice),
  onUse(c, sk) {
    sacrifice(c, T.s3Sacrifice);
    sk.clashPower += 1;
    sk.dmgBonus += 0.25;
  },
};

const ex: SkillDef = {
  id: 'surtr_ex', name: 'Twilight', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 5, target: 'single', coins: [{}, {}, {}, {}],
  cost: { res: 'flame', amount: T.flameCost },
  description: `ULTIME. 4 Coins. Sacrifice ${T.exSacrifice * 100} % PV max puis ${T.twilightTurns} tours de Twilight : Coin Power +${T.twilightCoin}, Clash +${T.twilightClash}, dégâts +${T.twilightDmg * 100} %. Contrepartie : dégâts subis +${T.twilightTakenMod * 100} %, perte de ${T.twilightDrain * 100} % PV max par fin de tour (peut la tuer), puis Burnout.`,
  conditionText: `10 Flame, PV > ${T.exMinHpPct * 100} %, pas déjà sous Twilight.`,
  costText: `${T.flameCost} Flame`,
  available: (u) => u.hp / u.maxHp > T.exMinHpPct && !hasTwilight(u),
  onUse(c) {
    sacrifice(c, T.exSacrifice);
    if (!c.self.alive) return;
    c.addStatus(c.self, 'surtr_twilight', 1, T.twilightTurns);
    c.log('✦ TWILIGHT : le crépuscule embrase Surtr ! ✦', 'transform', { uid: c.self.uid, twilight: true });
  },
};

const parry: SkillDef = {
  id: 'surtr_def', name: 'Flame Parry', slot: 'def', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [{ headText: 'Burn 2/2.', onHead: (c) => { if (c.target) c.addStatus(c.target, 'burn', 2, 2); } }, {}],
  description: "Contre offensif clashable (2 Coins, aucun sacrifice de PV) : une parade enflammée. Head sur la 1re pièce : Burn 2/2. Gagne 1 Flame.",
  onUse(c) { c.addRes(c.self, 'flame', 1); },
};

export const surtr: CharacterDef = {
  id: 'surtr', name: 'Surtr', title: 'Lævateinn, Sovereign of Flame', franchise: 'Arknights', color: '#ff5a1f',
  source: "Création originale (inspirée d'Arknights)", official: false,
  description: "Épéiste de feu qui paie sa puissance en PV. Plus elle est blessée, plus elle frappe fort ; avec 10 Flame elle déclenche Twilight : deux tours de puissance extrême au prix de sa propre survie.",
  hp: 250, speed: [4, 6], defense: 60, offense: 62, staggerThresholds: [30],
  res: { slash: 0.25, pierce: 2, blunt: 1 },
  sinRes: { wrath: 0.75, lust: 1, sloth: 1, gluttony: 1, gloom: 1.25, pride: 1, envy: 1 },
  skills: [s1, s2, s3, ex, parry],
  resources: [{ key: 'flame', label: 'Flame', max: 10, initial: 0, color: '#ff6a2b', desc: '10 Flame = Twilight.' }],
  statuses: [twilightStatus],
  passives: [
    { id: 'laevateinn', icon: 'surtr_laevateinn.webp', name: 'Lævateinn', description: `Dégâts +${T.missingHpScale * 100} % × PV manquants (max +${T.missingHpCap * 100} %).` },
    { id: 'cinder_heart', icon: 'surtr_cinder_heart.webp', name: 'Cinder Heart', description: 'Gagne 1 Flame à chaque perte de PV et 2 Flame en gagnant un Clash. Seuil de Stagger abaissé (30 %).' },
    { id: 'twilight', icon: 'surtr_twilight.webp', name: 'Twilight', description: "Ultime à 10 Flame. Puissance extrême 2 tours, mais drain de PV, vulnérabilité et Burnout final." },
  ],
  notes: [
    'Les sacrifices de PV (et le drain de Twilight) ignorent le Shield et ne peuvent JAMAIS la faire entrer en Stagger : seuls les coups ennemis le peuvent.',
    "Twilight n'est lançable qu'au-dessus de 50 % PV ; son drain de fin de tour peut la tuer.",
  ],
  hooks: {
    damageDealtMod(c) {
      const missing = 1 - c.self.hp / c.self.maxHp;
      return Math.min(T.missingHpCap, missing * T.missingHpScale);
    },
    damageTakenMod: (c) => (hasTwilight(c.self) ? T.twilightTakenMod : 0),
    coinPowerMod: (c) => (hasTwilight(c.self) ? T.twilightCoin : 0),
    onSkillUsed(c, sk) {
      if (!hasTwilight(c.self)) return;
      sk.clashPower += T.twilightClash;
      sk.dmgBonus += T.twilightDmg;
    },
    onDamaged(c) {
      c.addRes(c.self, 'flame', 1);
    },
    onClashResult(c, _sk, won) {
      if (won) c.addRes(c.self, 'flame', 2);
    },
  },
};
