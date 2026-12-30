import type { CharacterDef, Ctx, SkillDef, SkillRuntime } from '../../engine/types';
import { CONFIG } from '../../engine/config';

// =====================================================================
//  SONIC — vitesse, Haste, Chaos Emeralds, transformation Super Sonic.
//  Toutes les valeurs d'équilibrage sont regroupées dans TUNING.
// =====================================================================
export const SONIC_TUNING = {
  /** Plafond de l'avantage de Speed pris en compte par Speed Blitz (+1 Base Power / point). */
  s1AdvCap: CONFIG.SPEED_ADVANTAGE_CAP,
  /** Plafond de l'avantage de Speed pour Somersault Kick (valeurs ×3 par point). */
  s3AdvCap: 2,
  s3ClashPerPoint: 1,
  s3CoinPerPoint: 3,
  /** High Speed Somersault Kick : ×2 par point, mais plafonné. */
  s32Mult: 2,
  s32ClashCap: 3,
  s32CoinCap: 8,
  s32DmgBonus: 0.15,
  s32MinSpeed: 5,
  superSpeed: 12,
  emeraldsNeeded: 7,
  hasteEndTurn: 1,
  /** Bind subi (tour suivant) quand Super Sonic redevient normal. */
  revertBind: 3,
  hasteOnHit: 2,
  hasteCap: 20,
};

const advantage = (c: Ctx): number => Math.max(0, c.self.speed - (c.target?.speed ?? c.self.speed));

const isSuper = (u: { flags: Record<string, number | boolean | string> }) => !!u.flags['super'];

/** Passive 1 : chaque attaque réussie donne +2 Haste au prochain tour. */
function hasteOnSuccess(c: Ctx, sk: SkillRuntime): void {
  if (sk.cancelled || !(sk.temp['hits'] > 0)) return;
  c.addStatus(c.self, 'haste', SONIC_TUNING.hasteOnHit, 0, { next: true, capPotency: SONIC_TUNING.hasteCap });
}

const s1: SkillDef = {
  id: 'sonic_s1', name: 'Speed Blitz', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, {}, {}],
  description: "3 Coins. +1 Base Power par point de Speed d'avance sur la cible (plafonné).",
  conditionText: `Base Power +1 par point de Speed supplémentaire (max +${SONIC_TUNING.s1AdvCap}).`,
  onUse(c, sk) {
    const adv = Math.min(advantage(c), SONIC_TUNING.s1AdvCap);
    if (adv > 0) {
      sk.base += adv;
      c.log(`Speed ${c.self.speed} contre ${c.target?.speed} : bonus de Base Power +${adv}.`, 'speed', { uid: c.self.uid, adv });
    }
  },
  afterAttack: hasteOnSuccess,
};

const s2: SkillDef = {
  id: 'sonic_s2', name: 'Homing Jump', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 8, target: 'single',
  coins: [
    {
      // RISQUE : Tails sur la 1re pièce d'ATTAQUE annule toute l'attaque (jamais pendant le clash).
      tailsText: "ANNULE toute l'attaque (uniquement pendant la phase d'attaque, après un Clash gagné).",
      onTails(c) {
        if (c.attacking && c.sk) c.sk.cancelled = true;
      },
    },
    {},
  ],
  description: "2 Coins, très gros dégâts. Si le 1er coin d'attaque fait Tails, l'attaque entière est annulée. Succès : +3 Chaos Emeralds.",
  conditionText: "Le Tails du 1er coin n'agit qu'APRÈS le Clash (phase d'attaque).",
  afterAttack(c, sk) {
    if (sk.cancelled || !(sk.temp['hits'] > 0)) return;
    gainEmeralds(c, 3);
    hasteOnSuccess(c, sk);
  },
};

function s3Bonuses(c: Ctx, sk: SkillRuntime, mult: number, capClash: number, capCoin: number): void {
  const adv = Math.min(advantage(c), SONIC_TUNING.s3AdvCap);
  if (adv <= 0) return;
  const clash = Math.min(capClash, adv * SONIC_TUNING.s3ClashPerPoint * mult);
  const coin = Math.min(capCoin, adv * SONIC_TUNING.s3CoinPerPoint * mult);
  sk.clashPower += clash;
  for (const k of sk.coins) k.power += coin;
  c.log(`Avantage de Speed +${adv} : Clash Power +${clash}, Coin Power +${coin}.`, 'speed', { uid: c.self.uid, adv });
}

const s3: SkillDef = {
  id: 'sonic_s3', name: 'Somersault Kick', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, {}, {}, {}],
  description: '4 Coins. +1 Clash Power et +3 Coin Power par point de Speed d\'avance (plafonné). Clash gagné : +4 Chaos Emeralds.',
  conditionText: `Avantage de Speed pris en compte : max ${SONIC_TUNING.s3AdvCap}.`,
  onUse(c, sk) {
    s3Bonuses(c, sk, 1, 99, 99);
  },
  onClashWin(c) {
    gainEmeralds(c, 4);
  },
  afterAttack: hasteOnSuccess,
};

const s32: SkillDef = {
  id: 'sonic_s3_2', name: 'High Speed Somersault Kick', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'single', replaces: 'sonic_s3',
  coins: [{}, {}, {}, {}],
  description: 'Remplace Somersault Kick à 5 Speed ou plus. Bonus doublés (plafonnés) et +15 % de dégâts. Clash gagné : +4 Chaos Emeralds.',
  conditionText: `Disponible si Speed ≥ ${SONIC_TUNING.s32MinSpeed}.`,
  available: (u) => u.speed >= SONIC_TUNING.s32MinSpeed && !isSuper(u),
  onUse(c, sk) {
    s3Bonuses(c, sk, SONIC_TUNING.s32Mult, SONIC_TUNING.s32ClashCap, SONIC_TUNING.s32CoinCap);
    sk.dmgBonus += SONIC_TUNING.s32DmgBonus;
  },
  onClashWin(c) {
    gainEmeralds(c, 4);
  },
  afterAttack: hasteOnSuccess,
};

const s33: SkillDef = {
  id: 'sonic_s3_3', name: 'Super Sonic Speed!', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 5, target: 'all', unclashable: true,
  coins: [{}, {}, {}, {}, {}, {}],
  description: 'ULTIME de Super Sonic. 6 Coins sur TOUS les adversaires, Unclashable. Obligatoire pendant la transformation. Après usage : retour à la normale, Emeralds consommées.',
  conditionText: 'Uniquement sous forme Super Sonic.',
  available: (u) => isSuper(u),
  forced: (u) => isSuper(u),
  afterAttack(c, sk) {
    if (sk.temp['revert']) return;
    sk.temp['revert'] = 1; // l'AoE appelle afterAttack une fois par cible : on ne revient qu'une fois
  },
};

function gainEmeralds(c: Ctx, n: number): void {
  if (isSuper(c.self)) return;
  const before = c.getRes(c.self, 'emeralds');
  const after = c.addRes(c.self, 'emeralds', n);
  if (after > before) c.log(`Sonic gagne ${after - before} Chaos Emerald(s) (${after}/${SONIC_TUNING.emeraldsNeeded}).`, 'info', { uid: c.self.uid, emeralds: after });
}

const dodge: SkillDef = {
  id: 'sonic_def', name: 'Spin Dash Dodge', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 6, target: 'self', coins: [{}],
  description: "Esquive (1 Coin). Si elle réussit : +2 Haste au prochain tour et +4 SP.",
  onClashWin(c) {
    c.addStatus(c.self, 'haste', 2, 0, { next: true });
    c.changeSp(c.self, 4, 'esquive');
  },
};

export const sonic: CharacterDef = {
  id: 'sonic', name: 'Sonic', title: 'The Blue Blur', franchise: 'Sonic the Hedgehog', color: '#1a6dff',
  source: 'Création originale', official: false,
  description: "Un sprinter : sa Speed et son Haste lui donnent l'initiative et des bonus de puissance. Il collecte 7 Chaos Emeralds pour devenir Super Sonic (invulnérable 1 tour, ultime de zone obligatoire).",
  clashCap: 30,
  hp: 225, speed: [3, 6], defense: 58, offense: 61, staggerThresholds: [50],
  res: { slash: 0.25, pierce: 1, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 1.25, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, s32, s33, dodge],
  resources: [
    { key: 'emeralds', label: 'Chaos Emeralds', max: SONIC_TUNING.emeraldsNeeded, initial: 0, color: '#27e0a6', desc: '7 Emeralds = Super Sonic.' },
  ],
  passives: [
    { id: 'supersonic', icon: 'sonic_supersonic.webp', name: 'Supersonic Speed', description: `Fin de tour : +${SONIC_TUNING.hasteEndTurn} Haste (prochain tour). Chaque attaque réussie : +${SONIC_TUNING.hasteOnHit} Haste. Haste max ${SONIC_TUNING.hasteCap}.` },
    { id: 'emeralds', icon: 'sonic_emeralds.webp', name: 'Chaos Emeralds', description: '≥ 7 Emeralds : transformation automatique en Super Sonic au tour suivant (Speed 12, invulnérable 1 tour, S3-3 obligatoire).' },
  ],
  notes: [
    'S2 Homing Jump : Tails sur la 1re pièce ANNULE l’attaque, mais seulement en phase d’attaque (pas pendant le Clash).',
    "Super Sonic n'est pas imbattable : la transformation est annoncée en fin de tour et l'ultime consomme toutes les Emeralds.",
  ],
  hooks: {
    onHitDealt(_c, _amount, _victim, sk) {
      sk.temp['hits'] = (sk.temp['hits'] ?? 0) + 1;
    },
    onTurnStart(c) {
      const u = c.self;
      if (isSuper(u) && u.flags['superFresh']) {
        u.invulnerable = true;
        c.log('Super Sonic est INVULNÉRABLE ce tour !', 'transform', { uid: u.uid });
      }
    },
    speedOverride(u) {
      return isSuper(u) ? SONIC_TUNING.superSpeed : null;
    },
    onSkillUsed(c, sk) {
      // Fin de la transformation après S3-3 (une seule fois par utilisation).
      if (sk.def.id === 'sonic_s3_3') {
        c.setFlag(c.self, 'revertPending', true);
      }
    },
    onTurnEnd(c) {
      const u = c.self;
      if (u.flags['revertPending']) {
        u.flags['super'] = false;
        u.flags['superFresh'] = false;
        u.flags['revertPending'] = false;
        c.setRes(u, 'emeralds', 0);
        c.addStatus(u, 'bind', SONIC_TUNING.revertBind, 0, { next: true }); // contre-coup de la transformation
        c.log(`Sonic redevient normal. Les Chaos Emeralds sont consommées. Épuisé : ${SONIC_TUNING.revertBind} Bind au prochain tour.`, 'transform', { uid: u.uid, super: false });
      } else if (isSuper(u)) {
        u.flags['superFresh'] = false; // l'invulnérabilité ne dure qu'un tour
      } else if (c.getRes(u, 'emeralds') >= SONIC_TUNING.emeraldsNeeded) {
        u.flags['super'] = true;
        u.flags['superFresh'] = true;
        c.log('✦ SONIC SE TRANSFORME EN SUPER SONIC ! ✦', 'transform', { uid: u.uid, super: true });
      }
      c.addStatus(u, 'haste', SONIC_TUNING.hasteEndTurn, 0, { next: true, capPotency: SONIC_TUNING.hasteCap });
    },
  },
};
