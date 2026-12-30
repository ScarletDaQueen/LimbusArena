import type { CardType, CharacterDef, Ctx, SkillDef, SkillRuntime, SpellDef, Unit } from '../../engine/types';

// =====================================================================
//  JEANNE D'ARC (ALTER) — Fate/Grand Order, Avenger « The Dragon Witch ».
//  Gameplay façon FGO :
//   - Chaque attaque est une CARTE : Quick (S1), Arts (S2) ou Buster (S3) ; le Noble Phantasm est une carte Buster.
//   - COMBOS : la carte jouée ce tour + celle du tour précédent forment un combo.
//       Double Quick  → Poise      Double Arts → gros gain de NP      Double Buster → Clash Power Up + Damage Up
//       Combos mixtes → la moitié de l'effet de chaque carte.   Rainbow (Q+A+B sur 3 tours) → soin + NP.
//   - Barre de NOBLE PHANTASM jusqu'à 300 % (Overcharge) : « La Grondement du Haine » coûte 100 %, l'Overcharge
//     (200 % / 300 %) renforce ses dégâts, son Burn et sa malédiction (Fragile). Elle vide toute la jauge.
//   - SORTS manuels (un seul bouton, temps de recharge) : Self-Modification, Dragon Witch, Ephemeral Dream.
// =====================================================================
export const JA_TUNING = {
  npMax: 300, npCost: 100,
  npTurn: 4,                 // Self-Restoration (Magical Energy) : +4 % par tour
  npHurt: 12,                // Avenger : bonus de NP quand elle encaisse un coup
  npHit: 2,                  // NP par coup qui touche
  npCard: { quick: 6, arts: 16, buster: 8 } as Record<CardType, number>,
  oblivion: 0.1,             // Oblivion Correction : +10 % de dégâts
  quickPoise: 3, quickPoiseCount: 2,
  artsNp: 60,
  busterClash: 1, busterDmg: 1,
  mixedPoise: 1, mixedNp: 15,
  rainbowHeal: 0.1, rainbowNp: 25,
  thornBurn: 1,
  npClash: 1, npClash300: 2, ocDmg: 0.25, npBurn: 2, npBurnCount: 2, curse: 1,
  cd: { selfMod: 5, witch: 6, dream: 6 },
  dreamHp: 0.15, dreamBuster: 0.5, dreamNp: 30,
};
const T = JA_TUNING;

const NP = 'np';
const np = (u: Unit): number => u.res[NP] ?? 0;
const CODE: Record<CardType, number> = { quick: 1, arts: 2, buster: 3 };
const CARD_NAME: Record<CardType, string> = { quick: 'Quick', arts: 'Arts', buster: 'Buster' };
const CARDS: CardType[] = ['quick', 'arts', 'buster'];
const fromCode = (n: number): CardType | null => CARDS[n - 1] ?? null;
const inf = (c: Ctx, id: string, p: number, k: number): void => { if (c.target?.alive) c.addStatus(c.target, id, p, k); };
const ignite = (p: number, k = 1) => (c: Ctx): void => inf(c, 'burn', p, k);

/** Effets d'une carte jouée en « première » ou « seconde » position d'un combo. `full` = combo double (effet complet). */
function cardEffect(c: Ctx, card: CardType, full: boolean): void {
  const u = c.self;
  const boost = Number(u.flags['selfmod'] ?? 0) > 0 ? 2 : 1; // Self-Modification : récolte de « stars » (Poise) doublée
  if (card === 'quick') {
    if (full) c.addStatus(u, 'poise', T.quickPoise * boost, T.quickPoiseCount);
    else c.addStatus(u, 'poise', T.mixedPoise * boost, 1);
  } else if (card === 'arts') {
    c.addRes(u, NP, full ? T.artsNp : T.mixedNp);
  } else {
    if (full) { c.addStatus(u, 'clash_power_up', T.busterClash, 0); c.addStatus(u, 'damage_up', T.busterDmg, 0); }
    else c.addStatus(u, 'damage_up', T.busterDmg, 0);
  }
}

function chain(c: Ctx, card: CardType): void {
  const u = c.self;
  const p1 = fromCode(Number(u.flags['card1'] ?? 0));   // carte du tour précédent
  const p2 = fromCode(Number(u.flags['card2'] ?? 0));   // il y a deux tours
  if (p1) {
    if (p1 === card) {
      c.log(`COMBO : Double ${CARD_NAME[card]} !`, 'info', { uid: u.uid });
      cardEffect(c, card, true);
    } else {
      c.log(`COMBO : ${CARD_NAME[p1]} → ${CARD_NAME[card]}`, 'info', { uid: u.uid });
      cardEffect(c, p1, false); cardEffect(c, card, false);
    }
    if (p2 && new Set([p2, p1, card]).size === 3) {
      c.log('COMBO ARC-EN-CIEL : Quick + Arts + Buster !', 'info', { uid: u.uid });
      c.heal(u, Math.round(u.maxHp * T.rainbowHeal));
      c.addRes(u, NP, T.rainbowNp);
    }
  }
  c.setFlag(u, 'card2', Number(u.flags['card1'] ?? 0));
  c.setFlag(u, 'card1', CODE[card]);
}

const NULLIFY = ['poise', 'haste', 'protection', 'shield', 'damage_up', 'power_up', 'clash_power_up', 'attack_power_up', 'defense_power_up', 'base_power_up', 'coin_power_up'];

const s1: SkillDef = {
  id: 'ja_s1', name: 'Flag Swing', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash', card: 'quick',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{ onHit: ignite(1) }, { onHit: ignite(1) }, { onHit: ignite(1) }],
  description: `[QUICK] Trois coups d'étendard rapides : chaque pièce qui touche inflige 1 Burn (1 Count). NP +${T.npCard.quick}.`,
};
const s2: SkillDef = {
  id: 'ja_s2', name: 'Flames of Resentment', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt', card: 'arts',
  basePower: 5, coinPower: 3, target: 'single',
  coins: [{ onHit: ignite(2) }, { onHit: ignite(2, 2), headText: 'Burn 2 (2 Count)' }],
  description: `[ARTS] Deux déflagrations de flammes noires : 2 Burn par pièce qui touche (la 2e : 2 Count). NP +${T.npCard.arts}.`,
};
const s3: SkillDef = {
  id: 'ja_s3', name: 'Crimson Slash', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash', card: 'buster',
  basePower: 6, coinPower: 4, target: 'single',
  coins: [{ onHit: ignite(1) }, { onHit: ignite(1) }, { onHit: ignite(1) }, { onHit: ignite(2), headText: 'Burn 2' }],
  description: `[BUSTER] Quatre coups d'épée dévastateurs : 1 Burn par pièce qui touche (la dernière : 2). NP +${T.npCard.buster}.`,
};
const ex: SkillDef = {
  id: 'ja_ex', name: 'La Grondement du Haine', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt', card: 'buster',
  basePower: 7, coinPower: 5, target: 'single',
  coins: [0, 1, 2, 3].map((i) => ({
    unbreakable: true,
    onHit: (c: Ctx) => {
      inf(c, 'burn', T.npBurn + Math.max(0, Number(c.self.flags['oc'] ?? 1) - 1), T.npBurnCount);
      // Dernière pièce : le Burn de la cible se déclenche aussitôt (sa Potency est infligée en dégâts).
      if (i === 3 && c.target?.alive) c.activateStatus(c.target, 'burn');
    },
    onHead: i === 3 ? (c: Ctx) => inf(c, 'fragile', T.curse * Number(c.self.flags['oc'] ?? 1), 2) : undefined,
    headText: i === 3 ? 'Curse (Fragile) selon l’Overcharge · le Burn de la cible se déclenche' : undefined,
  })),
  cost: { res: NP, amount: T.npCost }, costText: `${T.npCost} % NP`, conditionText: `NP ≥ ${T.npCost} %.`,
  description: `NOBLE PHANTASM [BUSTER] : annule les buffs de la cible, puis 4 frappes Unbreakable (Burn par pièce ; la dernière déclenche le Burn de la cible). Clash Power Up +1 (+2 à 300 % de NP). OVERCHARGE (NP 200 % / 300 %) : +${T.ocDmg * 100} % de dégâts par niveau, Burn renforcé, et la dernière pièce (Face) maudit la cible (Fragile). Vide toute la jauge.`,
  onUse(c, sk: SkillRuntime) {
    const oc = 1 + Math.floor(np(c.self) / 100); // le coût (100) est déjà payé : le reste donne l'Overcharge
    c.setFlag(c.self, 'oc', oc);
    sk.dmgBonus += T.ocDmg * (oc - 1);
    c.addStatus(c.self, 'clash_power_up', oc >= 3 ? T.npClash300 : T.npClash, 0, { next: false }); // utilisé dès le clash de ce tour
    c.log(`Overcharge ×${oc} !`, 'info', { uid: c.self.uid });
  },
  beforeAttack(c) {
    const t = c.target; if (!t) return;
    for (const id of NULLIFY) c.clearStatus(t, id);
  },
  afterAttack(c) { c.addRes(c.self, NP, -np(c.self)); },
};
const guard: SkillDef = {
  id: 'ja_def', name: "Dragon Witch's Counter", slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.npHurt} NP et l'attaquant prend 3 Burn (1 Count).`,
  onClashWin(c) {
    c.addRes(c.self, NP, T.npHurt);
    const a = c.target; if (a && a.alive) c.addStatus(a, 'burn', 3, 1);
  },
};

// ------------------------------------------------------------------ Sorts
const SPELLS: SpellDef[] = [
  {
    id: 'selfmod', name: 'Self-Modification EX', cooldown: T.cd.selfMod,
    description: `Pendant 3 tours : +2 Damage Up chaque tour et la récolte de « stars » est doublée (le Poise des combos Quick ×2). Recharge ${T.cd.selfMod} tours.`,
    use(c) { c.setFlag(c.self, 'selfmod', 2); c.addStatus(c.self, 'damage_up', 2, 0); },
  },
  {
    id: 'witch', name: 'Dragon Witch EX', cooldown: T.cd.witch,
    description: `Tous les alliés : +2 Damage Up ce tour et le suivant (+3 pour les alliés Dragon : Natsu, Ragna). Recharge ${T.cd.witch} tours.`,
    use(c) {
      for (const a of c.alliesOf(c.self)) {
        if (!a.alive) continue;
        const p = ['natsu', 'ragna'].includes(a.charId) ? 3 : 2;
        c.addStatus(a, 'damage_up', p, 0); c.addStatus(a, 'damage_up', p, 0, { next: true });
      }
    },
  },
  {
    id: 'dream', name: 'Ephemeral Dream A', cooldown: T.cd.dream,
    description: `Perd ${T.dreamHp * 100} % de ses PV max (jamais mortel), devient INVULNÉRABLE ce tour, ses cartes Buster infligent +${T.dreamBuster * 100} % de dégâts, et gagne +${T.dreamNp} % NP. Recharge ${T.cd.dream} tours.`,
    use(c) {
      const u = c.self;
      u.hp = Math.max(1, u.hp - Math.round(u.maxHp * T.dreamHp));
      u.invulnerable = true;
      c.setFlag(u, 'dream', 1);
      c.addRes(u, NP, T.dreamNp);
    },
  },
];

export const jeannealter: CharacterDef = {
  id: 'jeannealter', name: "Jeanne d'Arc (Alter)", title: 'The Dragon Witch', franchise: 'Fate/Grand Order', color: '#5b1f6e',
  source: 'Fate/Grand Order (adaptation)', official: false,
  description: "L'Avenger née de la haine. Elle enchaîne cartes Quick, Arts et Buster pour former des combos, charge son Noble Phantasm jusqu'à 300 % et déchaîne ses flammes noires.",
  hp: 220, speed: [3, 6], defense: 50, offense: 60, staggerThresholds: [50],
  res: { slash: 0.25, pierce: 2, blunt: 1 },
  sinRes: { wrath: 0.75, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, guard, ex],
  spells: SPELLS,
  spellButton: { name: 'Spells', iconId: 'ja_spells', description: 'Active un ou plusieurs sorts avant ta carte (gratuit, avec temps de recharge).' },
  resources: [
    { key: NP, label: 'NP', max: T.npMax, initial: 0, color: '#d6a73a', counter: true, suffix: '%', desc: `Noble Phantasm : ${T.npCard.quick}/${T.npCard.arts}/${T.npCard.buster} % par carte Quick/Arts/Buster, +${T.npHit} % par coup, +${T.npTurn} % par tour, +${T.npHurt} % quand elle encaisse un coup. ${T.npCost} % pour lancer le NP ; au-delà : Overcharge (max 300 %).` },
  ],
  passives: [
    { id: 'cards', icon: 'jeannealter_cards.webp', name: 'Command Cards', description: 'S1 = Quick, S2 = Arts, S3 = Buster. La carte jouée forme un COMBO avec celle du tour précédent : Double Quick = Poise, Double Arts = gros NP, Double Buster = Clash Power Up + Damage Up. Quick + Arts + Buster sur 3 tours = Arc-en-ciel (soin + NP).' },
    { id: 'avenger', icon: 'jeannealter_avenger.webp', name: 'Avenger', description: `Gagne +${T.npHurt} % de NP quand elle encaisse un coup, et l'attaquant prend ${T.thornBurn} Burn (1 Count).` },
    { id: 'restore', icon: 'jeannealter_restore.webp', name: 'Self-Restoration (Magical Energy) A+', description: `+${T.npTurn} % de NP au début de chaque tour.` },
    { id: 'oblivion', icon: 'jeannealter_oblivion.webp', name: 'Oblivion Correction A', description: `+${T.oblivion * 100} % de dégâts infligés.` },
  ],
  notes: ['Chaque attaque est une carte (Quick / Arts / Buster) : enchaîne-les pour les combos.', 'Sa barre de NP monte jusqu\'à 300 % (Overcharge).', 'Ses sorts s\'activent manuellement via le bouton « Spells ».'],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, NP, T.npTurn);
      for (const sp of SPELLS) { const k = 'cd_' + sp.id; if (Number(u.flags[k] ?? 0) > 0) u.flags[k] = Number(u.flags[k]) - 1; }
      const sm = Number(u.flags['selfmod'] ?? 0);
      if (sm > 0) { c.addStatus(u, 'damage_up', 2, 0); u.flags['selfmod'] = sm - 1; }
    },
    onTurnEnd(c) { delete c.self.flags['dream']; },
    onSkillUsed(c, sk) {
      const card = sk.def.card; if (!card) return;
      c.addRes(c.self, NP, T.npCard[card]);
      chain(c, card);
    },
    onDamaged(c, _amount, attacker) {
      c.addRes(c.self, NP, T.npHurt);
      if (attacker && attacker.alive) c.addStatus(attacker, 'burn', T.thornBurn, 1);
    },
    onHitDealt(c) { if (!c.sk?.def.cost) c.addRes(c.self, NP, T.npHit); },
    damageDealtMod(c, _victim, sk) {
      let m = T.oblivion;
      if (Number(c.self.flags['dream'] ?? 0) && sk.def.card === 'buster') m += T.dreamBuster;
      return m;
    },
  },
};
