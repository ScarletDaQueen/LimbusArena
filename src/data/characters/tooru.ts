import type { CharacterDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  TOORU — JoJo Part 8 (JoJolion) + WONDER OF U.
//  Le Rock Human qui vit sous l'identité du Dr Satoru Akefu. Son Stand, Wonder of U, ne frappe pas : il laisse
//  la CALAMITÉ (une loi naturelle négative, automatique, à portée infinie) s'abattre sur quiconque le POURSUIT.
//  • CALAMITÉ : dès qu'un ennemi le prend pour cible, il subit un MALHEUR avant même que son coup n'arrive.
//    Le niveau de Calamité du poursuivant monte à chaque fois (karma), et redescend s'il se tient tranquille.
//  • FLOW (0-20) : +1 par tour, +1 par malheur provoqué. Carburant de l'ultime « The flow of things... ».
//  • ROCK HUMAN : régénération. LOCACACA 6251 : une fois, il évite la mort... mais l'ÉCHANGE ÉQUIVALENT le rattrape.
//  Faiblesse (lore) : la Calamité ne touche que ceux qui le visent. Un ennemi qui ne l'attaque pas, ou qui esquive, y échappe.
// =====================================================================
export const TOORU_TUNING = {
  flowMax: 20, flowPerTurn: 1, flowPerDisaster: 1,
  calMax: 10, calPerPursuit: 1, calDecay: 2,
  // Malheurs : probabilités cumulées et valeurs (L = niveau de Calamité du poursuivant)
  pDebris: 0.35, pSlip: 0.6, pCollateral: 0.8, pRebound: 0.95,
  debrisBase: 4, debrisPerL: 3,
  slipSp: 3, slipSpPerL: 2, slipPowerPerL: 3, // −(1 + floor(L/3)) Coin Power
  collatBase: 3, collatPerL: 3,
  reboundBase: 2, reboundPerL: 2, reboundBind: 1,
  catBase: 8, catPerL: 4,
  s1Bleed: 1, s1BleedCount: 1, s1Last: 3, s1LastCount: 2,
  s2Protect: 2, s2Flow: 1,
  s3Cal: 2,
  exCost: 8, exCal: 3, exDisasters: 2, omenCount: 2,
  defCal: 2, defFlow: 2, defProtect: 1,
  regenPct: 0.03,
  locacacaHeal: 0.4, exchangeDelay: 2, exchangePct: 0.25,
};
const T = TOORU_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
export const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
export const CALAMITY_USERS = ['tooru', 'tooruh', 'wou'];
const toorus = (c: Ctx, victim: Unit): Unit | undefined => c.state.units.find((x) => CALAMITY_USERS.includes(x.charId) && x.alive && x.team !== victim.team);

/** Monte la Calamité de la victime d'un cran et renvoie son niveau. */
export const raise = (c: Ctx, victim: Unit, by: number): number => {
  c.addStatus(victim, 'calamity', by, 0, { capPotency: T.calMax });
  return c.potency(victim, 'calamity');
};

/**
 * UN MALHEUR : un accident « banal » qui tourne mal pour la victime. Gravité = niveau de Calamité L.
 *  Débris (35 %) · Glissade (25 %) · Dommage collatéral (20 %) · Rebond (15 %) · Catastrophe (5 %).
 */
export function disaster(c: Ctx, tooru: Unit, victim: Unit, sk: SkillRuntime | null): void {
  if (!victim.alive) return;
  const L = Math.max(1, c.potency(victim, 'calamity'));
  const r = c.rand();
  c.addRes(tooru, 'flow', T.flowPerDisaster);
  if (r < T.pDebris) {
    c.log('Calamité : un morceau de façade se détache et tombe sur le poursuivant !', 'info', { uid: victim.uid });
    c.damageFixed(victim, T.debrisBase + T.debrisPerL * L, tooru, 'Calamité : chute de débris');
  } else if (r < T.pSlip) {
    c.log('Calamité : le poursuivant glisse sur une flaque, son coup part de travers !', 'info', { uid: victim.uid });
    if (sk) sk.finalPower -= 1 + Math.floor(L / T.slipPowerPerL);
    c.changeSp(victim, -(T.slipSp + T.slipSpPerL * L), 'Calamité');
  } else if (r < T.pCollateral) {
    const ally = c.alliesOf(victim).find((a) => a.uid !== victim.uid && a.alive);
    const who = ally ?? victim;
    c.log(`Calamité : le malheur ricoche sur ${ally ? 'son allié' : 'le poursuivant lui-même'} !`, 'info', { uid: who.uid });
    c.damageFixed(who, T.collatBase + T.collatPerL * L, tooru, 'Calamité : dommage collatéral');
  } else if (r < T.pRebound) {
    c.log('Calamité : un objet banal rebondit et le heurte en pleine articulation !', 'info', { uid: victim.uid });
    c.damageFixed(victim, T.reboundBase + T.reboundPerL * L, tooru, 'Calamité : rebond');
    c.addStatus(victim, 'bind', T.reboundBind, 0, { next: true });
  } else {
    c.log('CALAMITÉ : tout s\'enchaîne contre le poursuivant. Son attaque est ANNULÉE !', 'ultimate', { uid: victim.uid });
    if (sk) sk.cancelled = true;
    c.damageFixed(victim, T.catBase + T.catPerL * L, tooru, 'Calamité : catastrophe');
  }
}

// ---------------------------------------------------------------- STATUTS
export const calamity: StatusDef = {
  id: 'calamity', name: 'Calamité', kind: 'debuff', usesPotency: true, usesCount: false, maxPotency: T.calMax,
  desc: `Niveau de malheur d'un poursuivant de Tooru. +${T.calPerPursuit} à chaque fois qu'il le prend pour cible ; gravité des malheurs = ce niveau. −${T.calDecay} à la fin de son tour.`,
  onTurnEnd(c, owner) { c.removeStatus(owner, 'calamity', T.calDecay, 0); },
};
export const omen: StatusDef = {
  id: 'omen', name: 'Mauvais présage', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: 9,
  desc: 'A vu le dos de Tooru. À la fin de son tour, s\'il a attaqué (n\'importe qui), un malheur le frappe. −1 Count par tour.',
  onTurnEnd(c, owner) {
    const t = toorus(c, owner);
    const last = owner.lastSkill ? c.skillOf(owner.lastSkill, owner) : undefined;
    if (t && owner.usedThisTurn && last?.kind === 'attack' && last.target !== 'self') {
      raise(c, owner, T.calPerPursuit);
      disaster(c, t, owner, null);
    }
    c.removeStatus(owner, 'omen', 0, 1);
  },
};

// ---------------------------------------------------------------- COMPÉTENCES
const s1: SkillDef = {
  id: 'tr_s1', name: 'Do Do Do, De Da Da Da', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', T.s1Bleed, T.s1BleedCount), headText: `${T.s1Bleed}/${T.s1BleedCount} Bleed.` },
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', T.s1Bleed, T.s1BleedCount), headText: `${T.s1Bleed}/${T.s1BleedCount} Bleed.` },
    { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.s1Last, T.s1LastCount), headText: `${T.s1Last}/${T.s1LastCount} Bleed.` },
  ],
  description: `Un essaim d'insectes de roche (les frelons de son nid) jaillit de son corps et pique la cible : 3 pièces perforantes. Chaque pièce qui touche inflige ${T.s1Bleed}/${T.s1BleedCount} Bleed ; la dernière, si Head, ${T.s1Last}/${T.s1LastCount} Bleed.`,
};
const s2: SkillDef = {
  id: 'tr_s2', name: 'Ob-La-Di, Ob-La-Da', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, { onHit: (c) => c.addRes(c.self, 'flow', T.s2Flow), headText: `+${T.s2Flow} Flow.` }],
  afterAttack(c) { c.addStatus(c.self, 'protection', T.s2Protect, 0, { next: true }); },
  description: `Les insectes de roche forment un rempart qui dévie tout et le recouvre : 2 pièces contondantes. La dernière pièce qui touche donne +${T.s2Flow} Flow. Après l'attaque : ${T.s2Protect} Protection (prochain tour).`,
};
const s3: SkillDef = {
  id: 'tr_s3', name: 'Akefu\'s Touch', slot: 's3', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [
    {},
    {},
    {
      onHit: (c) => {
        const t = tgt(c);
        raise(c, t, T.s3Cal);
        c.log('Wonder of U touche : l\'objet est imprégné de Calamité !', 'info', { uid: c.self.uid });
        disaster(c, c.self, t, null);
      },
      headText: `Imprègne de Calamité : +${T.s3Cal} Calamité à la cible puis un malheur la frappe.`,
    },
  ],
  description: `Sous l'apparence du Dr Satoru Akefu, Wonder of U effleure la cible (ou ce qu'elle porte) : 3 pièces contondantes. La dernière qui touche imprègne la cible de Calamité : +${T.s3Cal} niveaux et un malheur immédiat.`,
};
const ex: SkillDef = {
  id: 'tr_ex', name: 'The Flow of Things Will Always Lead to Calamity', slot: 'ex', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  cost: { res: 'flow', amount: T.exCost }, costText: `${T.exCost} Flow`,
  conditionText: `${T.exCost} Flow.`,
  description: `« Le cours des choses mène toujours à la calamité. » Tooru tourne le dos : TOUS les ennemis le voient. Chacun gagne +${T.exCal} Calamité, subit ${T.exDisasters} malheurs, puis reçoit ${T.omenCount} Mauvais présage (à la fin de son tour, s'il a attaqué n'importe qui, un malheur le frappe). Inclassable : la Calamité est automatique.`,
  onUse(c) {
    c.log('« The flow of things will always lead to calamity. »', 'ultimate', { uid: c.self.uid });
    for (const e of c.enemiesOf(c.self)) {
      if (!e.alive) continue;
      raise(c, e, T.exCal);
      for (let i = 0; i < T.exDisasters; i++) disaster(c, c.self, e, null);
      c.addStatus(e, 'omen', 0, T.omenCount);
    }
  },
};
const def: SkillDef = {
  id: 'tr_def', name: 'Lie Low', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'self', coins: [{}], conditionText: 'Défense.',
  description: `Il ne fait rien. Il laisse faire. Parade réussie : l'attaquant gagne +${T.defCal} Calamité, Tooru gagne +${T.defFlow} Flow et ${T.defProtect} Protection (prochain tour).`,
  onClashWin(c) {
    const t = c.target;
    if (t && t.alive) raise(c, t, T.defCal);
    c.addRes(c.self, 'flow', T.defFlow);
    c.addStatus(c.self, 'protection', T.defProtect, 0, { next: true });
  },
};

export const tooru: CharacterDef = {
  id: 'tooru', name: 'Tooru & Wonder of U', title: 'Rock Human + Stand', franchise: 'JoJo (Part 8)', color: '#c9a24e',
  source: "JoJo's Bizarre Adventure : JoJolion (adaptation)", official: false,
  description: "Un Rock Human affable qui vit sous la peau du Dr Akefu. Son Stand ne se bat pas : il laisse la calamité s'abattre sur quiconque le poursuit. Plus on le traque, plus c'est grave.",
  hp: 230, speed: [2, 5], defense: 58, offense: 52, staggerThresholds: [50],
  res: { slash: 0.25, pierce: 2, blunt: 1 },
  sinRes: { wrath: 1.25, lust: 1, sloth: 0.75, gluttony: 1.5, gloom: 0.75, pride: 1.25, envy: 1 },
  skills: [s1, s2, s3, ex, def],
  statuses: [calamity, omen],
  resources: [
    { key: 'flow', label: 'Flow', max: T.flowMax, initial: 0, color: '#c9a24e', counter: true, desc: `+${T.flowPerTurn} par tour, +${T.flowPerDisaster} par malheur provoqué. ${T.exCost} : The Flow of Things.` },
  ],
  passives: [
    { id: 'wou', icon: 'tooru_wou.webp', name: 'Wonder of U', description: "Tout ennemi qui l'attaque subit un MALHEUR avant que son coup n'arrive (Calamité +1 à chaque poursuite). Malheurs : chute de débris (35 %), glissade (25 %), dommage collatéral sur son allié (20 %), rebond + Bind (15 %), catastrophe qui annule l'attaque (5 %). Leur gravité dépend du niveau de Calamité." },
    { id: 'karma', icon: 'tooru_karma.webp', name: 'Natural Law of Calamity', description: `La Calamité d'un poursuivant monte à chaque poursuite (max ${T.calMax}) et ne retombe que de ${T.calDecay} par tour : s'acharner coûte de plus en plus cher. Seuls ceux qui le visent sont touchés : esquiver ou attaquer son allié évite tout.` },
    { id: 'rock', icon: 'tooru_rock.webp', name: 'Rock Human', description: `Régénère ${T.regenPct * 100} % de ses PV max à la fin de chaque tour.` },
    { id: 'mango', icon: 'tooru_mango.webp', name: 'Mango Allergy', description: 'Allergique aux mangues : subit 50 % de dégâts en plus des attaques Gluttony.' },
    { id: 'loca', icon: 'tooru_loca.webp', name: 'Locacaca 6251', description: `Une fois par combat, un coup fatal le laisse à ${T.locacacaHeal * 100} % de ses PV : il a mangé le fruit. Mais l'Échange Équivalent le rattrape ${T.exchangeDelay} tours plus tard : il perd alors ${T.exchangePct * 100} % de ses PV max (peut le tuer).` },
  ],
  notes: [
    "Tooru reste neutre : sans cible, la Calamité n'a rien à frapper. Son kit est un piège plus qu'une attaque.",
    "Faiblesse : l'Échange Équivalent. Après Locacaca, finir le travail avant le sursis est possible.",
    "Les deux réunis : le Rock Human et son Stand agissent de concert. Voir aussi « Tooru (Rock Human) » et « Wonder of U » pour les jouer séparément.",
    "Écoute Elvis (« The Wonder of You ») et Crazy Train. Mort à 87 ans au moins, chapitre 108.",
  ],
  hooks: {
    onTurnStart(c) {
      c.addRes(c.self, 'flow', T.flowPerTurn);
    },
    onTargeted(c, attacker, sk) {
      const t = c.self;
      raise(c, attacker, T.calPerPursuit);
      disaster(c, t, attacker, sk);
    },
    onTurnEnd(c) {
      const u = c.self;
      if (u.hp > 0) c.heal(u, Math.round(u.maxHp * T.regenPct));
      if (n(u, 'exch') > 0) {
        u.flags['exch'] = n(u, 'exch') - 1;
        if (n(u, 'exch') === 0) {
          c.log('Échange Équivalent : le prix de Locacaca est exigé.', 'ultimate', { uid: u.uid });
          c.damageFixed(u, Math.round(u.maxHp * T.exchangePct), null, 'Échange Équivalent');
        }
      }
    },
    onLethal(c) {
      const u = c.self;
      if (n(u, 'loca')) return false;
      u.flags['loca'] = 1;
      u.hp = Math.max(1, Math.round(u.maxHp * T.locacacaHeal));
      u.flags['exch'] = T.exchangeDelay;
      c.log('Tooru mange un Locacaca : ses blessures se referment !', 'revive', { uid: u.uid });
      return true;
    },
  },
};

export const TOORU_SKILLS: SkillDef[] = [s1, s2, s3, ex, def];
