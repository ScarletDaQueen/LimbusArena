import type { CharacterDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  MEGUMIN — Konosuba (création originale)
//  Archimage « tout ou rien » : Mana, magie explosive, incantation en 2 tours, EXPLOSION.
//  Contrepartie : fragile pendant le chant, interrompue si elle est Stagger, et épuisée
//  (Stagger 3 tours, Mana à 0, Sanity effondrée, puis 4 Fragile au réveil) après Explosion.
// =====================================================================
export const MEGUMIN_TUNING = {
  manaMax: 12,
  manaStart: 6,
  manaPerTurn: 2,
  chantCost: 2,
  explosionCost: 8,
  explosion: { basePower: 54, coinPower: 14, burn: 5, burnCount: 3 },
  /** Dégâts subis en plus pendant le tour où elle chante. */
  chantVulnerability: 0.5,
  /** Tours d'immobilisation après Explosion (le tour de l'Explosion ne compte pas). */
  exhaustTurns: 3,
  /** Fragile subi au réveil. */
  wakeFragile: 4,
  exhaustSp: -25,
  flareCost: 2,
  burstCost: 4,
  /** Clash Power bonus d'Explosive Burst. */
  burstClash: 6,
  manaOnHit: 1,
  /** « Megumin's only magic! » : tours de charge avant l'incantation automatique. */
  onlyMagicTurns: 3,
};
const T = MEGUMIN_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const chanted = (u: Unit): boolean => (u.statuses['chant']?.count ?? 0) > 0 && u.flags['chantTurn'] !== undefined;

const statuses: StatusDef[] = [
  { id: 'chant', name: 'Incantation', kind: 'neutral', usesPotency: false, usesCount: true, maxCount: 3,
    desc: 'Megumin chante : elle est vulnérable (+50 % dégâts subis) ce tour. Explosion devient disponible au tour suivant.',
    onTurnEnd(c, owner) { c.removeStatus(owner, 'chant', 0, 1); } },
  { id: 'exhausted', name: 'Épuisement', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: 4,
    desc: `Megumin est épuisée (Stagger) pendant ${T.exhaustTurns} tours, puis se relève avec ${T.wakeFragile} Fragile.`,
  },
];

const s1: SkillDef = {
  id: 'megu_s1', name: 'Staff Bash', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { onHit: (c) => { c.addRes(c.self, 'mana', T.manaOnHit); } }],
  description: 'Un coup de bâton maladroit. 2 pièces ; une touche rend 1 Mana.',
};
const s2: SkillDef = {
  id: 'megu_s2', name: 'Crimson Flare', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'pierce', basePower: 4, coinPower: 4, target: 'single',
  cost: { res: 'mana', amount: T.flareCost },
  coins: [
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 2, 1); } },
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 2, 1); } },
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 3, 2); } },
  ],
  description: 'Magie explosive de poche : 3 pièces qui allument de plus en plus de Burn. Coûte 2 Mana.',
  costText: `${T.flareCost} Mana`,
};
const s3: SkillDef = {
  id: 'megu_s3', name: 'Explosive Burst', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 4, target: 'all',
  cost: { res: 'mana', amount: T.burstCost },
  coins: [
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 2, 1); } },
    { onHit: (c) => { c.addStatus(tgt(c), 'burn', 3, 1); } },
  ],
  onUse(_c, sk) { sk.clashPower += T.burstClash; },
  description: `Une petite explosion qui frappe TOUS les ennemis (2 pièces chacun, Burn). +${T.burstClash} Clash Power. Coûte 4 Mana.`,
  costText: `${T.burstCost} Mana`,
};
const chant: SkillDef = {
  id: 'megu_chant', name: 'Chant — « Darkness Blacker than Black… »', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'blunt', basePower: 0, coinPower: 0, target: 'self',
  cost: { res: 'mana', amount: T.chantCost },
  coins: [],
  available: (u) => !chanted(u) && u.res['mana'] >= T.explosionCost - T.manaPerTurn + T.chantCost,
  description: 'Incantation : prépare EXPLOSION pour le tour suivant. Pendant le chant, Megumin subit +50 % de dégâts. Si elle est Stagger, l’incantation est interrompue et sa Mana perdue.',
  conditionText: 'Il faut assez de Mana pour lancer ensuite Explosion (8).',
  costText: `${T.chantCost} Mana`,
  onUse(c) {
    castChant(c, 'Megumin entonne son incantation… « Ô lueur cramoisie, éveille-toi ! »');
  },
};
const explosion: SkillDef = {
  id: 'megu_explosion', name: 'EXPLOSION!', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: T.explosion.basePower, coinPower: T.explosion.coinPower, target: 'all', unclashable: true,
  cost: { res: 'mana', amount: T.explosionCost },
  coins: [{ unbreakable: true, onHit: (c) => { c.addStatus(tgt(c), 'burn', T.explosion.burn, T.explosion.burnCount); } }],
  available: (u, st) => (u.statuses['chant']?.count ?? 0) > 0 && Number(u.flags['chantTurn']) < st.turn,
  description: 'UNE seule pièce, monstrueuse, sur TOUS les ennemis. Unclashable. Nécessite d’avoir chanté au tour précédent. Épuisement lourd ensuite.',
  conditionText: 'Avoir chanté au tour précédent + 8 Mana.',
  costText: `${T.explosionCost} Mana`,
  afterAttack(c, sk) {
    if (sk.temp['done']) return;
    sk.temp['done'] = 1;
    const u = c.self;
    c.clearStatus(u, 'chant');
    u.flags['chantTurn'] = -99;
    c.setRes(u, 'mana', 0);
    c.changeSp(u, T.exhaustSp, 'Explosion');
    c.addStatus(u, 'exhausted', 1, 1);
    c.forceStagger(u);
    u.staggerLeft = T.exhaustTurns + 1; // Stagger pendant exhaustTurns tours, puis réveil (voir onTurnStart)
    c.log('Megumin s’effondre, vidée de toute sa magie…', 'stagger', { uid: u.uid, exhausted: true });
  },
};

/** Lance l'incantation (statut + vulnérabilité du tour), sans toucher à la Mana. */
function castChant(c: Ctx, text: string): void {
  c.addStatus(c.self, 'chant', 2, 0);
  c.self.flags['chantTurn'] = c.state.turn;
  c.log(text, 'ultimate', { uid: c.self.uid, chant: true });
}

const barrier: SkillDef = {
  id: 'megu_def', name: 'Magic Barrier', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 3, coinPower: 5, target: 'self', coins: [{}],
  description: "Défense (1 Coin) : gagne un Shield de 40 PV en l'invoquant. Si elle remporte le clash, récupère 3 Mana et 4 SP.",
  onUse(c) {
    c.addStatus(c.self, 'shield', 40, 0);
    // Megumin's only magic! : chargé à fond, la défense déclenche l'incantation gratuitement.
    const u = c.self;
    if (c.getRes(u, 'only') >= T.onlyMagicTurns && !chanted(u) && !u.statuses['exhausted']) {
      c.setRes(u, 'only', 0);
      castChant(c, 'Megumin\'s only magic ! L’incantation se déclenche d’elle-même… « Ô lueur cramoisie, éveille-toi ! »');
    }
  },
  onClashWin(c) { c.addRes(c.self, 'mana', 3); c.changeSp(c.self, 4, 'barrière'); },
};

export const megumin: CharacterDef = {
  id: 'megumin', name: 'Megumin', title: 'Archwizard of the Crimson Demon Clan', franchise: 'Konosuba', color: '#e01b24',
  source: 'Création originale', official: false,
  description: 'Une archimage obsédée par les explosions. Elle gère sa Mana, chante un tour entière (vulnérable), puis lâche EXPLOSION : une seule pièce monstrueuse sur toute l’équipe adverse. Elle est ensuite en Stagger 3 tours, puis se relève avec 4 Fragile.',
  hp: 185, speed: [2, 5], defense: 50, offense: 62, staggerThresholds: [50],
  res: { slash: 1.5, pierce: 1.5, blunt: 1 },
  sinRes: { wrath: 0.5, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, chant, explosion, barrier],
  statuses,
  resources: [
    { key: 'mana', label: 'Mana', max: T.manaMax, initial: T.manaStart, color: '#6f7cff', desc: '+2 par tour. Sorts et Explosion en consomment.' },
    { key: 'only', label: "Megumin's only magic!", max: T.onlyMagicTurns, initial: 0, color: '#ff5a3c', desc: 'Se charge de +1 par tour. À 3 : sa prochaine défense lance Chant automatiquement (gratuit).' },
  ],
  passives: [
    { id: 'mana', icon: 'megumin_mana.webp', name: 'Réserve de Mana', description: `+${T.manaPerTurn} Mana par tour (max ${T.manaMax}). Une touche de Staff Bash rend ${T.manaOnHit} Mana.` },
    { id: 'chant', icon: 'megumin_chant.webp', name: 'Incantation vulnérable', description: 'Le tour où elle chante, elle subit +50 % de dégâts ; un Stagger interrompt l’incantation (Mana perdue).' },
    { id: 'only_magic', icon: 'megumin_only_magic.webp', name: "Megumin's only magic!", description: `Se charge en ${T.onlyMagicTurns} tours (+1 par tour). Chargé à ${T.onlyMagicTurns}, Magic Barrier lance automatiquement Chant (sans Mana) et la charge retombe à 0. Rien ne se charge après Explosion.` },
    { id: 'exhaust', icon: 'megumin_exhaust.webp', name: 'Épuisement', description: `Après Explosion : Mana à 0, Sanity ${T.exhaustSp}, Stagger pendant ${T.exhaustTurns} tours, puis réveil avec ${T.wakeFragile} Fragile.` },
  ],
  notes: ['Explosion est volontairement très puissante mais prévisible : le chant la rend fragile, et un adversaire qui survit la punit.'],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      if (u.statuses['exhausted'] && !u.staggered) {
        c.clearStatus(u, 'exhausted');
        c.addStatus(u, 'fragile', T.wakeFragile, 0);
        c.log(`Megumin se relève, tremblante… (${T.wakeFragile} Fragile)`, 'info', { uid: u.uid });
      }
      c.addRes(u, 'mana', T.manaPerTurn);
      if (!u.statuses['exhausted']) c.addRes(u, 'only', 1);
    },
    damageTakenMod(c) {
      const u = c.self;
      return u.flags['chantTurn'] === c.state.turn ? T.chantVulnerability : 0;
    },
    onStagger(c) {
      const u = c.self;
      if (u.statuses['chant']) {
        c.clearStatus(u, 'chant');
        c.setRes(u, 'mana', 0);
        c.log('L’incantation de Megumin est INTERROMPUE !', 'info', { uid: u.uid });
      }
    },
  },
};
export type { SkillRuntime };
