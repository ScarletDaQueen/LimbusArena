import type { CardType, CharacterDef, Ctx, SkillDef, SkillRuntime, SpellDef, Unit } from '../../engine/types';

// =====================================================================
//  JEANNE D'ARC (Ruler) — Fate/Grand Order. Gameplay FGO (support / protectrice) :
//   Cartes Quick (S1) / Arts (S2) / Buster (S3), COMBOS avec la carte du tour précédent
//   (Double Quick = Poise, Double Arts = gros NP, Double Buster = Clash Power Up + Damage Up),
//   barre de NP jusqu'à 300 % (Overcharge), sorts manuels (bouton « Spells »).
//   NP « Luminosité Eternelle » (Arts) : toute l'équipe est invulnérable ce tour + Protection,
//   soins selon l'Overcharge (sans malus).
// =====================================================================
export const JD_TUNING = {
  npMax: 300, npCost: 100,
  npTurn: 3, npHurt: 5, npHit: 1,
  npCard: { quick: 5, arts: 10, buster: 5 } as Record<CardType, number>,
  magicRes: 0.1,
  quickPoise: 3, quickPoiseCount: 2, artsNp: 40, busterClash: 1, busterDmg: 1,
  mixedPoise: 1, mixedNp: 10, rainbowHeal: 0.1, rainbowNp: 15,
  b1: { prot: 1, clash: 1 }, b2: { prot: 2, clash: 2 }, b3: { prot: 3, clash: 3 }, npClash: 4,
  protNp: 3, healPerOc: 0.08,
  cd: { revelation: 5, prayer: 6, light: 6 },
};
const T = JD_TUNING;
const NP = 'np';
const np = (u: Unit): number => u.res[NP] ?? 0;
const CODE: Record<CardType, number> = { quick: 1, arts: 2, buster: 3 };
const CARD_NAME: Record<CardType, string> = { quick: 'Quick', arts: 'Arts', buster: 'Buster' };
const CARDS: CardType[] = ['quick', 'arts', 'buster'];
const fromCode = (n: number): CardType | null => CARDS[n - 1] ?? null;
/** Avant les clashs : Protection + Clash Power Up à toute l'équipe (Jeanne comprise). */
const bless = (c: Ctx, prot: number, clash: number): void => {
  for (const a of c.alliesOf(c.self)) {
    if (!a.alive) continue;
    c.addStatus(a, 'protection', prot, 1);
    c.addStatus(a, 'clash_power_up', clash, 0);
  }
};
const inf = (c: Ctx, id: string, p: number, k: number): void => { if (c.target?.alive) c.addStatus(c.target, id, p, k); };

function cardEffect(c: Ctx, card: CardType, full: boolean): void {
  const u = c.self;
  const boost = Number(u.flags['revel'] ?? 0) > 0 ? 2 : 1; // Revelation : récolte de « stars » (Poise) doublée
  if (card === 'quick') c.addStatus(u, 'poise', (full ? T.quickPoise : T.mixedPoise) * boost, full ? T.quickPoiseCount : 1);
  else if (card === 'arts') c.addRes(u, NP, full ? T.artsNp : T.mixedNp);
  else if (full) { c.addStatus(u, 'clash_power_up', T.busterClash, 0); c.addStatus(u, 'damage_up', T.busterDmg, 0); }
  else c.addStatus(u, 'damage_up', T.busterDmg, 0);
}

function chain(c: Ctx, card: CardType): void {
  const u = c.self;
  const p1 = fromCode(Number(u.flags['card1'] ?? 0));
  const p2 = fromCode(Number(u.flags['card2'] ?? 0));
  if (p1) {
    if (p1 === card) { c.log(`COMBO : Double ${CARD_NAME[card]} !`, 'info', { uid: u.uid }); cardEffect(c, card, true); }
    else { c.log(`COMBO : ${CARD_NAME[p1]} → ${CARD_NAME[card]}`, 'info', { uid: u.uid }); cardEffect(c, p1, false); cardEffect(c, card, false); }
    if (p2 && new Set([p2, p1, card]).size === 3) {
      c.log('COMBO ARC-EN-CIEL : Quick + Arts + Buster !', 'info', { uid: u.uid });
      c.heal(u, Math.round(u.maxHp * T.rainbowHeal)); c.addRes(u, NP, T.rainbowNp);
    }
  }
  c.setFlag(u, 'card2', Number(u.flags['card1'] ?? 0));
  c.setFlag(u, 'card1', CODE[card]);
}

const s1: SkillDef = {
  id: 'jd_s1', name: 'Holy Banner Thrust', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce', card: 'quick',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{ onHit: (c) => c.addStatus(c.self, 'protection', 1, 1) }, { onHit: (c) => c.addStatus(c.self, 'protection', 1, 1) }],
  onUse(c) { bless(c, T.b1.prot, T.b1.clash); },
  description: `[QUICK] Avant les clashs : toute l'équipe gagne ${T.b1.prot} Protection et ${T.b1.clash} Clash Power Up. Deux coups d'étendard : chaque pièce qui touche donne 1 Protection (1 Count) à Jeanne. NP +${T.npCard.quick}.`,
};
const s2: SkillDef = {
  id: 'jd_s2', name: 'Divine Judgement', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'blunt', card: 'arts',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [{}, { onHead: (c) => inf(c, 'bind', 1, 1), headText: 'Bind 1' }],
  onUse(c) { bless(c, T.b2.prot, T.b2.clash); },
  description: `[ARTS] Avant les clashs : toute l'équipe gagne ${T.b2.prot} Protection et ${T.b2.clash} Clash Power Up. Jugement divin : 2 coups. La 2e pièce, sur Face, inflige 1 Bind (la cible est « Bound »). NP +${T.npCard.arts}.`,
};
const s3: SkillDef = {
  id: 'jd_s3', name: 'True Name Revelation', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'slash', card: 'buster',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [0, 1, 2].map(() => ({ onHit: (c: Ctx) => inf(c, 'fragile', 1, 1) })),
  onUse(c) { bless(c, T.b3.prot, T.b3.clash); },
  description: `[BUSTER] Avant les clashs : toute l'équipe gagne ${T.b3.prot} Protection et ${T.b3.clash} Clash Power Up. La vérité mise à nu : 3 coups, chaque pièce qui touche inflige 1 Fragile (1 Count) — la défense de la cible s'effondre. NP +${T.npCard.buster}.`,
};
const ex: SkillDef = {
  id: 'jd_ex', name: 'Luminosité Eternelle', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'blunt', card: 'arts',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  cost: { res: NP, amount: T.npCost }, costText: `${T.npCost} % NP`, conditionText: `NP ≥ ${T.npCost} %.`,
  description: `NOBLE PHANTASM [ARTS] : TOUTE l'équipe est INVULNÉRABLE ce tour et gagne ${T.protNp} Protection (ce tour et le suivant) et ${T.npClash} Clash Power Up. OVERCHARGE (200 % / 300 %) : soigne l'équipe de ${T.healPerOc * 100} % des PV max par niveau. Vide toute la jauge (aucun malus pour Jeanne).`,
  onUse(c, _sk: SkillRuntime) {
    const oc = 1 + Math.floor(np(c.self) / 100);
    c.log(`LUMINOSITÉ ETERNELLE ! Overcharge ×${oc}`, 'ultimate', { uid: c.self.uid });
    for (const a of c.alliesOf(c.self)) {
      if (!a.alive) continue;
      a.invulnerable = true;
      c.addStatus(a, 'protection', T.protNp, 1); c.addStatus(a, 'protection', T.protNp, 1, { next: true });
      c.addStatus(a, 'clash_power_up', T.npClash, 0);
      if (oc > 1) c.heal(a, Math.round(a.maxHp * T.healPerOc * (oc - 1)));
    }
    c.addRes(c.self, NP, -np(c.self));
  },
};
const guard: SkillDef = {
  id: 'jd_def', name: 'Holy Shield', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}],
  conditionText: 'Défense.',
  description: `Défense (1 pièce, Coin Power 5). Esquive réussie : +${T.npHurt} NP et 2 Protection (1 Count).`,
  onClashWin(c) { c.addRes(c.self, NP, T.npHurt); c.addStatus(c.self, 'protection', 2, 1); },
};

const SPELLS: SpellDef[] = [
  {
    id: 'revelation', name: 'Revelation A', cooldown: T.cd.revelation,
    description: `Pendant 3 tours : +2 Poise (2 Count) chaque tour, et la récolte de « stars » est doublée (Poise des combos Quick ×2). Recharge ${T.cd.revelation} tours.`,
    use(c) { c.setFlag(c.self, 'revel', 2); c.addStatus(c.self, 'poise', 2, 2); },
  },
  {
    id: 'prayer', name: 'After Pure Prayer EX', cooldown: T.cd.prayer,
    description: `Toute l'équipe : +1 Damage Up ce tour. Jeanne gagne +20 % de NP et ses cartes Arts infligent +30 % ce tour. Recharge ${T.cd.prayer} tours.`,
    use(c) {
      for (const a of c.alliesOf(c.self)) if (a.alive) c.addStatus(a, 'damage_up', 1, 0);
      c.addRes(c.self, NP, 20); c.setFlag(c.self, 'prayer', 1);
    },
  },
  {
    id: 'light', name: 'Restoration of the Radiant Holy Light A', cooldown: T.cd.light,
    description: `Tous les adversaires : 2 Fragile ce tour (défense en baisse). Toute l'équipe : 1 Protection (1 Count). Recharge ${T.cd.light} tours.`,
    use(c) {
      for (const e of c.enemiesOf(c.self)) if (e.alive) c.addStatus(e, 'fragile', 2, 0);
      for (const a of c.alliesOf(c.self)) if (a.alive) c.addStatus(a, 'protection', 1, 1);
    },
  },
];

export const jeannedarc: CharacterDef = {
  id: 'jeannedarc', name: "Jeanne d'Arc", title: 'The Holy Maiden', franchise: 'Fate/Grand Order', color: '#c9a93a',
  source: 'Fate/Grand Order (adaptation)', official: false,
  description: "La Ruler, sainte protectrice. Elle enchaîne cartes Quick, Arts et Buster, protège toute l'équipe avec Luminosité Eternelle et brise la défense adverse.",
  hp: 240, speed: [3, 6], defense: 55, offense: 50, staggerThresholds: [50],
  res: { slash: 1, pierce: 0.25, blunt: 2 },
  sinRes: { pride: 0.75, wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, envy: 1 },
  skills: [s1, s2, s3, guard, ex],
  spells: SPELLS,
  spellButton: { name: 'Spells', iconId: 'jd_spells', description: 'Active un ou plusieurs sorts avant ta carte (gratuit, avec temps de recharge).' },
  resources: [
    { key: NP, label: 'NP', max: T.npMax, initial: 0, color: '#e8d27a', counter: true, suffix: '%', desc: `Noble Phantasm : ${T.npCard.quick}/${T.npCard.arts}/${T.npCard.buster} % par carte Quick/Arts/Buster, +${T.npHit} % par coup, +${T.npTurn} % par tour, +${T.npHurt} % quand elle encaisse un coup. ${T.npCost} % pour lancer le NP ; au-delà : Overcharge (max 300 %).` },
  ],
  passives: [
    { id: 'cards', icon: 'jeannedarc_cards.webp', name: 'Command Cards', description: 'S1 = Quick, S2 = Arts, S3 = Buster. La carte jouée forme un COMBO avec celle du tour précédent : Double Quick = Poise, Double Arts = gros NP, Double Buster = Clash Power Up + Damage Up. Quick + Arts + Buster sur 3 tours = Arc-en-ciel (soin + NP).' },
    { id: 'mres', icon: 'jeannedarc_mres.webp', name: 'Magic Resistance EX', description: `Subit ${T.magicRes * 100} % de dégâts en moins.` },
    { id: 'saint', icon: 'jeannedarc_saint.webp', name: 'Saint', description: `+${T.npTurn} % de NP par tour et +${T.npHurt} % quand elle encaisse un coup.` },
  ],
  notes: ['Chaque attaque est une carte (Quick / Arts / Buster) : enchaîne-les pour les combos.', "Sa barre de NP monte jusqu'à 300 % (Overcharge).", 'Son NP protège toute l\'équipe (invulnérabilité).'],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, NP, T.npTurn);
      for (const sp of SPELLS) { const k = 'cd_' + sp.id; if (Number(u.flags[k] ?? 0) > 0) u.flags[k] = Number(u.flags[k]) - 1; }
      const r = Number(u.flags['revel'] ?? 0);
      if (r > 0) { c.addStatus(u, 'poise', 2, 2); u.flags['revel'] = r - 1; }
    },
    onTurnEnd(c) { delete c.self.flags['prayer']; },
    onSkillUsed(c, sk) {
      const card = sk.def.card; if (!card) return;
      c.addRes(c.self, NP, T.npCard[card]);
      chain(c, card);
    },
    onDamaged(c) { c.addRes(c.self, NP, T.npHurt); },
    onHitDealt(c) { if (!c.sk?.def.cost) c.addRes(c.self, NP, T.npHit); },
    damageDealtMod(c, _victim, sk) { return Number(c.self.flags['prayer'] ?? 0) && sk.def.card === 'arts' ? 0.3 : 0; },
    damageTakenMod() { return -T.magicRes; },
  },
};
