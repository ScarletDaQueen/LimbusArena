import type { CharacterDef, Ctx, SkillDef, StatusDef } from '../../engine/types';

// =====================================================================
//  GOKU — Ki, jauge de rage, Super Saiyan, Kamehameha.
//  Super Saiyan est une fenêtre de puissance limitée : drain de Ki,
//  durée de 3 tours, puis épuisement (Power Down, Defense Level Down, Fragile).
// =====================================================================
export const GOKU_TUNING = {
  kiMax: 10,
  kiStart: 3,
  kiPerTurn: 2,
  rageMax: 8,
  /** Super Saiyan */
  ssjTurns: 3,
  ssjKiDrain: 2,
  ssjCoinPower: 1,
  ssjClashPower: 2,
  ssjBasePower: 1,
  ssjDmgBonus: 0.1,
  ssjHaste: 1,
  ssjSpOnTransform: 10,
  ssjBurnPotency: 1,
  ssjBurnCount: 2,
  /** Épuisement après Super Saiyan (tour suivant). */
  exhaustPowerDown: 2,
  exhaustDefLevelDown: 4,
  exhaustFragile: 1,
  /** Kamehameha */
  kameCost: 6,
  kameExtraKiCap: 4,
  kameBasePerKi: 2,
  kameBindSelf: 2,
  kameFragileSelf: 1,
};

const G = GOKU_TUNING;
const isSSJ = (c: Ctx) => c.count(c.self, 'super_saiyan') > 0;

const s1: SkillDef = {
  id: 'goku_s1', name: 'Dragon Fist Barrage', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [
    { headText: '+1 Ki.', onHead(c) { c.addRes(c.self, 'ki', 1); } },
    { headText: '+1 Ki.', onHead(c) { c.addRes(c.self, 'ki', 1); } },
    {},
  ],
  description: 'Corps-à-corps, 3 Coins (Blunt). Chaque Head sur les 2 premières pièces : +1 Ki.',
};

const s2: SkillDef = {
  id: 'goku_s2', name: 'Ki Blast', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'single',
  cost: { res: 'ki', amount: 2 },
  coins: [
    { headText: 'Inflige Burn 1/1.', onHead(c) { if (c.target) c.addStatus(c.target, 'burn', 1, 1); } },
    {},
  ],
  description: 'Attaque à distance, 2 Coins (Pierce). Coûte 2 Ki. Head sur la 1re pièce : Burn 1 (Count 1).',
  costText: '2 Ki',
};

const s3: SkillDef = {
  id: 'goku_s3', name: 'Meteor Combination', slot: 's3', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, {}, {}, {}],
  description: '4 Coins (Blunt), enchaînement de coups. Au dernier coup, Head : Bind 1 sur la cible au prochain tour.',
};
s3.coins[3] = { headText: 'Bind 1 (prochain tour).', onHead(c) { if (c.target) c.addStatus(c.target, 'bind', 1, 0, { next: true }); } };

const s32: SkillDef = {
  id: 'goku_s3_2', name: 'Super Saiyan Meteor Smash', slot: 's3', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'single', replaces: 'goku_s3',
  coins: [{}, {}, {}, {}, {}],
  description: 'Remplace Meteor Combination en Super Saiyan : 5 Coins. Le dernier coup, Head : Bind 2 (prochain tour).',
  conditionText: 'Uniquement sous Super Saiyan.',
  available: (u) => (u.statuses['super_saiyan']?.count ?? 0) > 0,
};
s32.coins[4] = { headText: 'Bind 2 (prochain tour).', onHead(c) { if (c.target) c.addStatus(c.target, 'bind', 2, 0, { next: true }); } };

const kame: SkillDef = {
  id: 'goku_kame', name: 'Kamehameha', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 12, coinPower: 12, target: 'single',
  cost: { res: 'ki', amount: G.kameCost },
  coins: [{}, { headText: 'Bind 1 (prochain tour).', onHead(c) { if (c.target) c.addStatus(c.target, 'bind', 1, 0, { next: true }); } }],
  description: `ULTIME. 2 Coins très puissants (Pierce), coûte ${G.kameCost} Ki. Consomme jusqu'à ${G.kameExtraKiCap} Ki supplémentaires (+${G.kameBasePerKi} Base Power par Ki). Contrepartie : Goku est Bind ${G.kameBindSelf} et Fragile ${G.kameFragileSelf} au tour suivant, et perd tout son Ki. Clashable : s'il perd le Clash, tout est gaspillé.`,
  costText: `${G.kameCost} Ki`,
  onUse(c, sk) {
    const extra = Math.min(G.kameExtraKiCap, c.getRes(c.self, 'ki'));
    if (extra > 0) {
      c.addRes(c.self, 'ki', -extra);
      sk.base += extra * G.kameBasePerKi;
      c.log(`Kamehameha : ${extra} Ki supplémentaires canalisés (Base Power +${extra * G.kameBasePerKi}).`, 'info', { uid: c.self.uid });
    }
    c.setRes(c.self, 'ki', 0);
    c.addStatus(c.self, 'bind', G.kameBindSelf, 0, { next: true });
    c.addStatus(c.self, 'fragile', G.kameFragileSelf, 0, { next: true });
  },
};

const teleport: SkillDef = {
  id: 'goku_def', name: 'Instant Transmission', slot: 'def', sin: 'gloom', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 6, target: 'self',
  coins: [{}],
  description: 'Esquive (1 Coin). Si elle réussit : +1 Ki et +4 SP.',
  onClashWin(c) {
    c.addRes(c.self, 'ki', 1);
    c.changeSp(c.self, 4, 'esquive');
  },
};

const superSaiyan: StatusDef = {
  id: 'super_saiyan', name: 'Super Saiyan', kind: 'buff', usesPotency: false, usesCount: true, maxCount: G.ssjTurns,
  desc: `Count = tours restants. Coin Power +${G.ssjCoinPower}, Clash Power +${G.ssjClashPower}, Base Power +${G.ssjBasePower}, dégâts +${G.ssjDmgBonus * 100} %, Haste ${G.ssjHaste}. Les pièces Head infligent Burn ${G.ssjBurnPotency}/${G.ssjBurnCount}. Drain de ${G.ssjKiDrain} Ki par tour ; épuisement à la fin.`,
};

export const goku: CharacterDef = {
  id: 'goku', name: 'Goku', title: 'Saiyan Raised on Earth', franchise: 'Dragon Ball', color: '#ff9a1f',
  source: 'Création originale', official: false,
  description: `Combattant polyvalent : mêlée (Blunt) et attaques de Ki (Pierce). Sa rage monte quand il frappe et encaisse ; jauge pleine = Super Saiyan (${G.ssjTurns} tours), puis épuisement. Ultime : Kamehameha.`,
  hp: 230, speed: [3, 6], defense: 58, offense: 61, staggerThresholds: [50],
  res: { slash: 1, pierce: 1.5, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1.25 },
  skills: [s1, s2, s3, s32, kame, teleport],
  resources: [
    { key: 'ki', label: 'Ki', max: G.kiMax, initial: G.kiStart, color: '#4dc3ff', desc: `+${G.kiPerTurn} par tour. Coûte pour Ki Blast et Kamehameha.` },
    { key: 'rage', label: 'Rage (transformation)', max: G.rageMax, initial: 0, color: '#ffd23f', desc: 'Pleine : Super Saiyan à la fin du tour.' },
  ],
  statuses: [superSaiyan],
  passives: [
    { id: 'kicontrol', name: 'Ki Control', description: `+${G.kiPerTurn} Ki au début de chaque tour (max ${G.kiMax}). Head sur Dragon Fist Barrage : +1 Ki.` },
    { id: 'saiyan', name: 'Saiyan Pride', description: 'Rage +1 par coup porté ou encaissé, +2 par clash perdu. Pleine à 8 : Super Saiyan en fin de tour.' },
    { id: 'ssj', name: 'Super Saiyan', description: `${G.ssjTurns} tours : puissance accrue, Head → Burn, Meteor Combination devient Meteor Smash (5 Coins). Fin : épuisement (Power Down ${G.exhaustPowerDown}, Defense Level Down ${G.exhaustDefLevelDown}, Fragile ${G.exhaustFragile}).` },
  ],
  notes: [
    'Super Saiyan consomme du Ki chaque tour : mal géré, il se termine avant 3 tours.',
    'Kamehameha vide son Ki et le laisse Bind/Fragile : un Clash perdu le punit durement.',
  ],
  hooks: {
    onTurnStart(c) {
      c.addRes(c.self, 'ki', G.kiPerTurn);
      if (isSSJ(c)) c.addStatus(c.self, 'haste', G.ssjHaste);
    },
    onSkillUsed(c, sk) {
      if (!isSSJ(c)) return;
      sk.clashPower += G.ssjClashPower;
      sk.base += G.ssjBasePower;
      sk.dmgBonus += G.ssjDmgBonus;
    },
    coinPowerMod(c) {
      return isSSJ(c) ? G.ssjCoinPower : 0;
    },
    onHitDealt(c) {
      c.addRes(c.self, 'rage', 1);
      // Super Saiyan : les pièces Head enflamment la cible.
      if (isSSJ(c) && c.head && c.target) c.addStatus(c.target, 'burn', G.ssjBurnPotency, G.ssjBurnCount);
    },
    onDamaged(c, _amount, attacker) {
      if (attacker) c.addRes(c.self, 'rage', 1);
    },
    onClashResult(c, _sk, won) {
      if (won) c.addRes(c.self, 'ki', 1);
      else c.addRes(c.self, 'rage', 2);
    },
    onTurnEnd(c) {
      const u = c.self;
      if (isSSJ(c)) {
        c.addRes(u, 'ki', -G.ssjKiDrain);
        c.removeStatus(u, 'super_saiyan', 0, 1);
        if (!u.statuses['super_saiyan'] || c.getRes(u, 'ki') <= 0) {
          c.clearStatus(u, 'super_saiyan');
          c.setRes(u, 'rage', 0);
          c.addStatus(u, 'power_down', G.exhaustPowerDown, 0, { next: true });
          c.addStatus(u, 'defense_level_down', G.exhaustDefLevelDown, 0, { next: true });
          c.addStatus(u, 'fragile', G.exhaustFragile, 0, { next: true });
          c.log('Goku redevient normal... ÉPUISEMENT (Power Down, Defense Level Down, Fragile).', 'transform', { uid: u.uid, ssj: false });
        }
      } else if (c.getRes(u, 'rage') >= G.rageMax) {
        c.addStatus(u, 'super_saiyan', 0, G.ssjTurns, { set: true });
        c.setRes(u, 'rage', 0);
        c.changeSp(u, G.ssjSpOnTransform, 'Super Saiyan');
        c.log('✦ GOKU SE TRANSFORME EN SUPER SAIYAN ! ✦', 'transform', { uid: u.uid, ssj: true });
      }
    },
  },
};
