import type { CharacterDef, Ctx, SkillDef, StatusDef } from '../../engine/types';
import { getStatusDef } from '../../engine/registry';

// =====================================================================
//  SUBARU NATSUKI — Return by Death (résurrection LIMITÉE à 1 fois).
//  Il apprend en souffrant (« Savoir »), meurt une fois, revient affaibli
//  (peu de PV, Sanity écrasée, Trauma) mais avec une partie de son Savoir.
//  Toutes les valeurs d'équilibrage sont dans SUBARU_TUNING.
// =====================================================================
export const SUBARU_TUNING = {
  /** PV au retour, en % des PV max (pas un full heal). */
  reviveHpPct: 0.35,
  /** Part du Savoir conservée + bonus d'expérience de la mort. */
  keepInfoPct: 0.5,
  infoBonus: 2,
  infoMax: 10,
  /** Sanity au retour. */
  reviveSp: -30,
  /** Durée du Trauma en tours complets. */
  traumaTurns: 3,
  traumaSpDrain: 4,
  /** Soulagement de Sanity quand le Trauma se termine. */
  traumaEndSp: 15,
  /** Savoir : +1 Coin Power par X points / +x% dégâts par point (plafonné). */
  infoPerCoinPower: 4,
  infoDmgPerPoint: 0.015,
  infoDmgCap: 0.15,
  /** S3 : Savoir consommé pour son bonus. */
  s3InfoCost: 3,
  s3ClashBonus: 3,
  s3DmgBonus: 0.15,
  /** Pouvoirs empruntés : Mana de Béatrice (contrat), +1 par tour. */
  manaMax: 8,
  manaStart: 2,
  manaPerTurn: 1,
  handCost: 1,
  minyaCost: 2,
  shamakCost: 4,
};

const T = SUBARU_TUNING;
const info = (c: Ctx) => c.getRes(c.self, 'info');

const s1: SkillDef = {
  id: 'subaru_s1', name: 'Desperate Flurry', slot: 's1', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'single',
  coins: [
    {},
    { tailsText: "+1 Savoir (apprendre de l'échec).", onTails(c) { c.addRes(c.self, 'info', 1); } },
  ],
  description: "2 Coins. Un enchaînement désespéré. Tails sur la 2e pièce : +1 Savoir.",
};

const s2: SkillDef = {
  id: 'subaru_s2', name: 'Stubborn Slash', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [
    {},
    {
      headText: 'Inflige Rupture 1/2.',
      onHead(c) { if (c.target) c.addStatus(c.target, 'rupture', 1, 2); },
    },
    {},
  ],
  description: "3 Coins, entaille obstinée. Head sur la 2e pièce : Rupture 1 (Count 2) sur la cible.",
};

const s3: SkillDef = {
  id: 'subaru_s3', name: 'Never Give Up', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [{}, {}, {}],
  description: `3 Coins. Si Subaru a au moins ${T.s3InfoCost} Savoir : les consomme pour Clash Power +${T.s3ClashBonus} et +${T.s3DmgBonus * 100} % de dégâts.`,
  conditionText: `Consomme ${T.s3InfoCost} Savoir (bonus uniquement s'il en a assez).`,
  onUse(c, sk) {
    if (info(c) >= T.s3InfoCost) {
      c.addRes(c.self, 'info', -T.s3InfoCost);
      sk.clashPower += T.s3ClashBonus;
      sk.dmgBonus += T.s3DmgBonus;
      c.log(`Subaru puise dans ses souvenirs (-${T.s3InfoCost} Savoir) : Clash +${T.s3ClashBonus}, dégâts +${T.s3DmgBonus * 100}%.`, 'info', { uid: c.self.uid });
    }
  },
};

// ---------- Pouvoirs de Béatrice et de la Main Invisible (coûtent du Mana de Béatrice) ----------
const tg = (c: Ctx) => c.target;

const invisibleHand: SkillDef = {
  id: 'subaru_hand', name: 'Invisible Hand', slot: 's1', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [
    { headText: 'Bind 1 au prochain tour.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'bind', 1, 0, { next: true }); } },
    { headText: '+1 Savoir.', onHead(c) { c.addRes(c.self, 'info', 1); } },
    { headText: 'Fragile 1 sur la cible.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'fragile', 1, 1); } },
  ],
  description: `3 Coins. Les mains invisibles de la Sorcière saisissent l'ennemi : Head 1 = Bind (prochain tour), Head 2 = +1 Savoir, Head 3 = Fragile. Coûte ${T.handCost} Mana de Béatrice.`,
  conditionText: `${T.handCost} Mana de Béatrice.`,
  costText: `${T.handCost} Mana`,
  cost: { res: 'mana', amount: T.handCost },
};

const minya: SkillDef = {
  id: 'subaru_minya', name: 'Minya (Beatrice)', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [
    { headText: 'Rupture 1/2.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'rupture', 1, 2); } },
    { headText: 'Bind 2 au prochain tour.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'bind', 2, 0, { next: true }); } },
    { headText: 'Rupture 1/2.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'rupture', 1, 2); } },
  ],
  description: `3 Coins. Béatrice lance ses pics de glace : Rupture et Bind sur Head. Coûte ${T.minyaCost} Mana de Béatrice.`,
  conditionText: `${T.minyaCost} Mana de Béatrice.`,
  costText: `${T.minyaCost} Mana`,
  cost: { res: 'mana', amount: T.minyaCost },
};

const alShamak: SkillDef = {
  id: 'subaru_shamak', name: 'Shamak', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 3, target: 'single',
  coins: [
    { headText: 'Burn 3/2.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'burn', 3, 2); } },
    { headText: 'Burn 3/2.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'burn', 3, 2); } },
    { headText: 'Burn 3/2.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'burn', 3, 2); } },
    { unbreakable: true, headText: 'Burn 4/3.', onHead(c) { if (tg(c)) c.addStatus(tg(c)!, 'burn', 4, 3); } },
  ],
  description: `4 Coins. Le sort de feu de Béatrice : Burn à chaque Head, dernière pièce Unbreakable. Coûte ${T.shamakCost} Mana de Béatrice.`,
  conditionText: `${T.shamakCost} Mana de Béatrice.`,
  costText: `${T.shamakCost} Mana`,
  cost: { res: 'mana', amount: T.shamakCost },
};

const dodge: SkillDef = {
  id: 'subaru_def', name: 'Rewind Dodge', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 6, target: 'self',
  coins: [{}],
  description: "Esquive (1 Coin). Si elle réussit : +1 Savoir, +4 SP, et si Subaru a ≥3 Savoir il en consomme 3 pour contre-attaquer gratuitement avec Desperate Flurry.",
  conditionText: 'Contre : 3 Savoir.',
  onClashWin(c) {
    c.addRes(c.self, 'info', 1);
    c.changeSp(c.self, 4, 'esquive');
    if (c.target && c.target.alive && info(c) >= 3) {
      c.addRes(c.self, 'info', -3);
      c.log('Subaru a déjà vu cette attaque : CONTRE !', 'info', { uid: c.self.uid });
      c.useFree(c.self, 'subaru_s1', c.target);
    }
  },
};

/** Trauma : suite directe de la mort. Fragile + Power Down, Sanity qui s'effondre et ne peut pas rester positive. */
const trauma: StatusDef = {
  id: 'trauma', name: 'Trauma', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: T.traumaTurns + 1,
  desc: `Après Return by Death : chaque tour Fragile 1, Power Down 1, -${T.traumaSpDrain} SP au début du tour ; la Sanity ne peut pas rester positive en fin de tour. Count = tours restants.`,
  onTurnStart(c, owner) {
    c.addStatus(owner, 'fragile', 1);
    c.addStatus(owner, 'power_down', 1);
    c.changeSp(owner, -T.traumaSpDrain, 'Trauma');
  },
  onTurnEnd(c, owner) {
    if (owner.sp > 0) c.changeSp(owner, -owner.sp, 'Trauma');
    c.removeStatus(owner, 'trauma', 0, 1);
    if (!owner.statuses['trauma']) {
      c.changeSp(owner, T.traumaEndSp, 'le Trauma se dissipe');
      c.log('Subaru se relève : le Trauma se dissipe.', 'info', { uid: owner.uid });
    }
  },
};

export const subaru: CharacterDef = {
  id: 'subaru', name: 'Subaru', title: 'Return by Death', franchise: 'Re:Zero', color: '#3fae4a',
  source: 'Création originale', official: false,
  description: "Un combattant fragile qui apprend en souffrant. Chaque coup encaissé nourrit son Savoir (bonus de Coin Power et de dégâts). Il peut mourir UNE fois : il revient avec 35 % de PV, une partie de son Savoir, mais traumatisé (Sanity écrasée, Fragile, Power Down).",
  hp: 215, speed: [2, 5], defense: 56, offense: 60, staggerThresholds: [50],
  res: { slash: 2, pierce: 0.25, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1.25, pride: 1, envy: 1 },
  skills: [s1, invisibleHand, s2, minya, s3, alShamak, dodge],
  resources: [
    { key: 'mana', label: 'Mana de Béatrice', max: T.manaMax, initial: T.manaStart, color: '#7aa7ff', desc: `+${T.manaPerTurn} par tour. Alimente Invisible Hand (${T.handCost}), Minya (${T.minyaCost}) et Al Shamak (${T.shamakCost}).` },
    { key: 'info', label: 'Savoir', max: T.infoMax, initial: 0, color: '#c9a227', desc: 'Gagné en encaissant des coups et en perdant des clashs. Conservé à moitié après Return by Death.' },
  ],
  statuses: [trauma],
  passives: [
    { id: 'rbd', icon: 'subaru_rbd.webp', name: 'Return by Death', description: `Une seule fois par partie : à la mort, revient avec ${T.reviveHpPct * 100} % de PV, invulnérable jusqu'à la fin du tour, débarrassé de ses altérations négatives. Garde ${T.keepInfoPct * 100} % de son Savoir (+${T.infoBonus}). Sanity ${T.reviveSp}. Subit Trauma ${T.traumaTurns} tours. Une 2e mort est définitive.` },
    { id: 'contract', icon: 'subaru_contract.webp', name: 'Contrat de Béatrice & Invisible Hand', description: `Subaru génère du Mana de Béatrice (+${T.manaPerTurn}/tour, max ${T.manaMax}) pour lancer Invisible Hand, Minya et Al Shamak en plus de ses compétences de base.` },
    { id: 'knowledge', icon: 'subaru_knowledge.webp', name: 'Learning by Dying', description: `+1 Savoir à chaque coup encaissé et chaque clash perdu. Savoir : +1 Coin Power par ${T.infoPerCoinPower} (max 2) et +${T.infoDmgPerPoint * 100} % de dégâts par point (max +${T.infoDmgCap * 100} %).` },
  ],
  notes: [
    "Return by Death n'est pas un soin : 35 % de PV, Sanity -30 (20 % de Head), Trauma, et une seule fois.",
    "La résurrection se déclenche via hooks.onLethal ; l'invulnérabilité du tour de retour évite qu'une attaque multi-pièces le tue immédiatement une 2e fois.",
  ],
  hooks: {
    onTurnStart(c) { c.addRes(c.self, 'mana', T.manaPerTurn); },
    onDamaged(c, _amount, attacker) {
      if (attacker) c.addRes(c.self, 'info', 1);
    },
    onClashResult(c, _sk, won) {
      if (!won) c.addRes(c.self, 'info', 1);
    },
    coinPowerMod(c) {
      return Math.min(2, Math.floor(info(c) / T.infoPerCoinPower));
    },
    damageDealtMod(c) {
      return Math.min(T.infoDmgCap, info(c) * T.infoDmgPerPoint);
    },
    onLethal(c) {
      const u = c.self;
      if (u.flags['revived']) return false; // 2e mort : définitive
      u.flags['revived'] = true;
      const before = info(c);
      u.hp = Math.max(1, Math.round(u.maxHp * T.reviveHpPct));
      for (const id of Object.keys(u.statuses)) {
        if (getStatusDef(id)?.kind === 'debuff') delete u.statuses[id];
      }
      u.pending = {};
      c.setRes(u, 'info', Math.ceil(before * T.keepInfoPct) + T.infoBonus);
      c.changeSp(u, T.reviveSp - u.sp, 'Return by Death');
      c.addStatus(u, 'trauma', 0, T.traumaTurns + 1, { set: true });
      u.invulnerable = true;
      c.log(`✦ RETURN BY DEATH ✦ Subaru revient à ${u.hp}/${u.maxHp} PV, Savoir ${before} → ${info(c)}. Trauma ${T.traumaTurns} tours.`, 'revive', { uid: u.uid });
      return true;
    },
  },
};
