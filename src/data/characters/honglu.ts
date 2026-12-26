import type { BattleState, CharacterDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';
import { getStatusDef } from '../../engine/registry';

// =====================================================================
//  HONG LU — The House of Spiders: The Ring Nursefather
//  Source : fiche Prydwen (kit officiel). Seules les valeurs numériques sont adaptées au PvP.
//  Corpus Ingredient est modélisé par deux ressources (Count = 'corpus', Potency = 'corpusPot')
//  car un statut à Count 0 disparaît dans le moteur et perdrait sa Potency.
// =====================================================================
export const HONGLU_TUNING = {
  /** Viewing the Tableau (officiel : 21). Réduit pour le PvP : -1 par tour où il utilise une compétence, -2 en fin de tour. */
  tableauStart: 12,
  tableauPerSkill: 1,
  tableauPerTurn: 2,
  corpusStart: 2,
  corpusMax: 40,
  corpusSpendThreshold: 10,
  /** +10 % dégâts par type d'effet négatif sur la cible (max 30 %). */
  typeDmg: 0.1,
  typeDmgCap: 0.3,
  /** +% de dégâts par point de poids d'attaque excédentaire (cible unique). */
  weightDmg: 0.3,
  /** Closing Time contre une seule cible : +100 % officiel, réduit. */
  closingSoloBonus: 0.5,
  artworkMaxBase: 3,
  artworkDmg: 0.1,
  corpusPerHitSkill: 5,
  corpusPerKill: 3,
  maestroSpHeal: 4,
  maestroPerTurn: 3,
};
const T = HONGLU_TUNING;

// ---------- Utilitaires ----------
const tgt = (c: Ctx): Unit => c.target as Unit;

/** Vrai la première fois par tour pour cette clé. */
function once(c: Ctx, key: string): boolean {
  const k = `o_${key}`;
  if (c.self.flags[k] === c.state.turn) return false;
  c.self.flags[k] = c.state.turn;
  return true;
}

function debuffTypes(t: Unit): number {
  let n = 0;
  for (const id of Object.keys(t.statuses)) if (getStatusDef(id)?.kind === 'debuff') n++;
  return n;
}
const typeBonus = (t: Unit, per = T.typeDmg, cap = T.typeDmgCap): number => Math.min(cap, per * debuffTypes(t));

function mark(c: Ctx): void {
  if (c.sk) c.sk.temp['inflicted'] = 1;
}

/** Inflige du Bleed (Potency / Count). Artwork: Tibia ajoute +1 Potency et +1 Count. */
function bleed(c: Ctx, t: Unit, pot: number, cnt = 0): void {
  if (c.self.statuses['artwork_tibia']) {
    if (pot > 0) pot += 1;
    if (cnt > 0) cnt += 1;
  }
  c.addStatus(t, 'bleed', pot, cnt);
  mark(c);
  if (c.sk) c.sk.temp['bleedGain'] = 1;
}

function inflict(c: Ctx, t: Unit, id: string, pot: number, cnt = 0, next = false): void {
  c.addStatus(t, id, pot, cnt, next ? { next: true } : undefined);
  mark(c);
}

function finalFromBleed(c: Ctx, sk: SkillRuntime, max: number): void {
  const b = tgt(c)?.statuses['bleed']?.potency ?? 0;
  sk.finalPower += Math.min(max, Math.floor(b / 4));
}

function coinAt(sk: SkillRuntime, index: number) {
  return sk.coins.find((x) => x.index === index);
}

/** Consomme du Corpus Ingredient (Count) ; chaque 10 consommés cumulés = +1 Potency. */
function spendCorpus(c: Ctx, n: number): number {
  const u = c.self;
  const have = c.getRes(u, 'corpus');
  const used = Math.min(n, have);
  if (used <= 0) return 0;
  c.setRes(u, 'corpus', have - used);
  let cum = Number(u.flags['corpusCum'] ?? 0) + used;
  while (cum >= 10) {
    cum -= 10;
    c.addRes(u, 'corpusPot', 1);
  }
  u.flags['corpusCum'] = cum;
  const pot = c.getRes(u, 'corpusPot');
  if (pot >= 2) {
    if (!u.statuses['artwork_tibia']) c.log('✦ Hong Lu dévoile « Artwork: Tibia » !', 'transform', { uid: u.uid });
    c.addStatus(u, 'artwork_tibia', pot, 0, { set: true });
  }
  c.log(`Hong Lu consomme ${used} Corpus Ingredient (reste ${c.getRes(u, 'corpus')}, Potency ${pot}).`, 'info', { uid: u.uid });
  return used;
}

/** Bonus de poids d'attaque (cible unique) selon la Potency de Corpus Ingredient. */
function weightBonus(c: Ctx, sk: SkillRuntime, baseWeight: number): number {
  const pot = c.getRes(c.self, 'corpusPot');
  let w = baseWeight;
  if (pot >= 3) w += 1;
  if (pot >= 5) w += 1;
  sk.temp['weight'] = w;
  sk.dmgBonus += T.weightDmg * (w - 1);
  return w;
}

// ---------- Statuts uniques ----------
const statuses: StatusDef[] = [
  {
    id: 'corpus_theater', name: 'Corpus Theater', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: 3,
    desc: "Quand la cible subit du Bleed d'Hong Lu : 3 Bleed Potency, 1 Bind ou 1 Defense Power Down (au hasard), puis Count -1.",
  },
  {
    id: 'artwork_tibia', name: 'Artwork: Tibia', kind: 'buff', usesPotency: true, usesCount: false, maxPotency: 9,
    desc: 'Potency = Potency de Corpus Ingredient. Base Power +Potency (max 3), +10 % dégâts, +1 Potency et +1 Count à chaque Bleed infligé.',
  },
];

// ---------- Compétences ----------
const s1: SkillDef = {
  id: 'honglu_s1', name: 'Anatomize', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 4, target: 'single', weight: 1,
  coins: [
    { onHit: (c) => bleed(c, tgt(c), 0, 1) },
    {
      onHit(c) {
        if (once(c, 's1_lvl')) {
          c.addStatus(tgt(c), 'defense_level_down', 2, 0, { next: true });
          c.addStatus(c.self, 'defense_level_up', 2, 0, { next: true });
          mark(c);
        }
      },
    },
  ],
  description: "2 Coins. +10 % dégâts par type d'effet négatif sur la cible (max 30 %), Final Power +1 par 4 Bleed (max 3). Pièce 1 : +1 Bleed Count. Pièce 2 : 2 Defense Level Down à la cible et 2 Defense Level Up à soi (prochain tour).",
  conditionText: 'Aucune.',
  onUse(c, sk) {
    sk.dmgBonus += typeBonus(tgt(c));
    finalFromBleed(c, sk, 3);
  },
};

const s2: SkillDef = {
  id: 'honglu_s2', name: 'Gather Ingredient — Blood-bathed Object', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', weight: 1,
  coins: [
    { onHit: (c) => bleed(c, tgt(c), 0, 2) },
    {
      onHit(c) {
        if (once(c, 's2_bind')) {
          inflict(c, tgt(c), 'bind', 1, 0, true);
          c.addStatus(c.self, 'haste', 1, 0, { next: true });
        }
      },
    },
    {
      onHit(c) {
        c.addRes(c.self, 'corpus', 4);
        const t = tgt(c);
        if (t.alive && debuffTypes(t) >= 5 && once(c, 'ribcage')) c.useFree(c.self, 'honglu_s2_2', t);
      },
    },
  ],
  description: "3 Coins. Seule compétence qui génère du Corpus Ingredient (+4). Avec 10+ Corpus : consomme 5 → Clash Power +1 et dernière pièce Unbreakable. Si la cible a 5+ types d'effets négatifs : enchaîne gratuitement « Improvised Ribcage ».",
  conditionText: 'Corpus ≥ 10 pour le bonus de clash / Unbreakable.',
  onUse(c, sk) {
    sk.dmgBonus += typeBonus(tgt(c));
    finalFromBleed(c, sk, 4);
    if (c.getRes(c.self, 'corpus') >= T.corpusSpendThreshold) {
      spendCorpus(c, 5);
      sk.clashPower += 1;
      sk.coins[sk.coins.length - 1].unbreakable = true;
    }
  },
};
// l'Offense Level officiel (63) est géré par offenseLevelBonus ci-dessous
(s2 as unknown as { offenseLevelBonusHint?: number }).offenseLevelBonusHint = undefined;
delete (s2 as unknown as Record<string, unknown>)['offenseLevelBonusHint'];

const s22: SkillDef = {
  id: 'honglu_s2_2', name: 'Installation Art no. 3 — Improvised Ribcage', slot: 'hidden', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'single', unclashable: true, weight: 1,
  coins: [
    { onHit: (c) => bleed(c, tgt(c), 2, 1) },
    {
      onHit(c) {
        const t = tgt(c);
        c.changeSp(t, -5, 'Ribcage');
        c.changeSp(c.self, 5, 'Ribcage');
        inflict(c, t, 'corpus_theater', 3);
      },
    },
  ],
  description: "Suite gratuite de Gather Ingredient (cible à 5+ types d'effets négatifs). Unclashable, 2 Coins : Bleed, +10 % dégâts par type négatif (max 50 %) sur la 2e pièce, 5 dégâts de SP, +5 SP à soi et inflige Corpus Theater.",
  conditionText: 'Déclenchée uniquement par Gather Ingredient.',
  available: () => false,
  onUse(c) {
    spendCorpus(c, 4);
  },
  beforeAttack(c, sk) {
    const t = tgt(c);
    const c2 = coinAt(sk, 1);
    const types = debuffTypes(t) + (t.statuses['bleed'] ? 0 : 1);
    if (c2) c2.dmgBonus += Math.min(0.5, T.typeDmg * types);
  },
};

const s3: SkillDef = {
  id: 'honglu_s3', name: "Tibia's Melody — Anatomization", slot: 's3', sin: 'lust', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 3, target: 'single', weight: 1,
  coins: [
    { onHit: (c) => bleed(c, tgt(c), 4, 1) },
    {
      onHit(c) {
        if (once(c, 's3_bind')) {
          inflict(c, tgt(c), 'bind', 1, 0, true);
          c.addStatus(c.self, 'haste', 1, 0, { next: true });
        }
      },
    },
    {
      onHit(c) {
        if (once(c, 's3_dd')) {
          inflict(c, tgt(c), 'damage_down', 1, 0, true);
          c.addStatus(c.self, 'slash_damage_up', 1, 0, { next: true });
        }
      },
    },
    { onHit: (c) => bleed(c, tgt(c), 0, 1) },
  ],
  description: "4 Coins. Avec 10+ Corpus : consomme jusqu'à 20 (Final Power +2, +1 % dégâts par Count, toutes pièces Unbreakable, poids d'attaque +1 à Potency 3 / +2 à Potency 5). +30 % dégâts par poids excédentaire. Bleed, Bind/Haste, Damage Down/Slash Damage Up.",
  conditionText: 'Corpus ≥ 10 pour la version renforcée.',
  onUse(c, sk) {
    finalFromBleed(c, sk, 3);
    if (c.getRes(c.self, 'corpus') >= T.corpusSpendThreshold) {
      const used = spendCorpus(c, 20);
      sk.finalPower += 2;
      sk.dmgBonus += used * 0.01;
      for (const k of sk.coins) k.unbreakable = true;
    }
    weightBonus(c, sk, 1);
  },
  beforeAttack(c, sk) {
    const c4 = coinAt(sk, 3);
    if (c4) c4.dmgBonus += typeBonus(tgt(c), 0.05, 0.3);
  },
};

const s32: SkillDef = {
  id: 'honglu_s3_2', name: "Closing Time — Your Flesh and Bones as the Gallery's Seats", slot: 's3', sin: 'lust', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 4, target: 'single', weight: 3, replaces: 'honglu_s3',
  coins: [
    { unbreakable: true, onHit: (c) => bleed(c, tgt(c), 3, 1) },
    {
      unbreakable: true,
      onHit(c) {
        if (once(c, 's32_bind')) {
          inflict(c, tgt(c), 'bind', 1, 0, true);
          c.addStatus(c.self, 'haste', 1, 0, { next: true });
        }
      },
    },
    {
      unbreakable: true,
      onHit(c) {
        if (once(c, 's32_dd')) {
          inflict(c, tgt(c), 'damage_down', 1, 0, true);
          c.addStatus(c.self, 'slash_damage_up', 1, 0, { next: true });
        }
      },
    },
    { unbreakable: true, onHit: (c) => bleed(c, tgt(c), 0, 1) },
    {
      unbreakable: true,
      onHit(c) {
        inflict(c, tgt(c), 'burn', 5, 1);
        inflict(c, tgt(c), 'corpus_theater', 3);
      },
    },
  ],
  description: "5 Coins Unbreakable, UNE SEULE FOIS par combat. Disponible quand Viewing the Tableau tombe à 0. Poids d'attaque 3 : +30 % dégâts par poids excédentaire, +50 % contre une cible unique. Après l'attaque : +10 SP et Somatic Frisson-inspiring Melody (Haste 1, Clash Power +1, +10 % dégâts au prochain tour).",
  conditionText: 'Viewing the Tableau = 0, une fois par combat.',
  available: (u: Unit) => u.alive && !u.flags['closingUsed'] && (u.res['tableau'] ?? 0) <= 0,
  onUse(c, sk) {
    c.setFlag(c.self, 'closingUsed', true);
    sk.dmgBonus += T.closingSoloBonus;
    if (c.getRes(c.self, 'corpus') >= T.corpusSpendThreshold) {
      const used = spendCorpus(c, 20);
      sk.finalPower += 2;
      sk.dmgBonus += used * 0.01;
    }
    weightBonus(c, sk, 3);
    finalFromBleed(c, sk, 3);
  },
  beforeAttack(c, sk) {
    const c5 = coinAt(sk, 4);
    if (c5) c5.dmgBonus += typeBonus(tgt(c), 0.05, 0.3);
  },
  afterAttack(c) {
    c.changeSp(c.self, 10, 'Somatic Frisson');
    c.addStatus(c.self, 'haste', 1, 0, { next: true });
    c.addStatus(c.self, 'clash_power_up', 1, 0, { next: true });
    c.addStatus(c.self, 'damage_up', 1, 0, { next: true });
    c.log('Hong Lu : Somatic Frisson-inspiring Melody (Haste, Clash Power, dégâts).', 'status', { uid: c.self.uid });
  },
};

const evade: SkillDef = {
  id: 'honglu_evade', name: 'Curating the Exhibition', slot: 'def', sin: 'lust', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 10, target: 'self', coins: [{}],
  description: "Esquive (1 Coin, Coin Power 10). Esquive réussie : Bind sur l'attaquant et Haste (prochain tour), puis « Vandalism is Prohibited » contre l'attaquant (Assist Defense).",
  conditionText: 'Défense.',
  onClashWin(c) {
    const a = c.target;
    if (!a || !a.alive) return;
    if (once(c, 'ev_bind')) {
      c.addStatus(a, 'bind', 1, 0, { next: true });
      c.addStatus(c.self, 'haste', 1, 0, { next: true });
    }
    c.useFree(c.self, 'honglu_counter', a);
  },
};

const counter: SkillDef = {
  id: 'honglu_counter', name: 'Please. Vandalism is Prohibited.', slot: 'hidden', sin: 'lust', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', weight: 1,
  coins: [{ onHit: (c) => bleed(c, tgt(c), 0, 1) }, { onHit: (c) => bleed(c, tgt(c), 2, 1) }],
  description: "Contre d'Assist Defense (déclenché par l'esquive). +10 % dégâts par type négatif (max 30 %), Coin Power +1 par 6 Bleed (max 2). 10+ Corpus : consomme 5 (Clash Power +1, dernière pièce Unbreakable).",
  conditionText: 'Déclenché après une esquive réussie.',
  available: () => false,
  onUse(c, sk) {
    sk.dmgBonus += typeBonus(tgt(c));
    const n = Math.min(2, Math.floor((tgt(c)?.statuses['bleed']?.potency ?? 0) / 6));
    if (n) for (const k of sk.coins) k.power += n;
    if (c.getRes(c.self, 'corpus') >= T.corpusSpendThreshold) {
      spendCorpus(c, 5);
      sk.clashPower += 1;
      sk.coins[sk.coins.length - 1].unbreakable = true;
    }
  },
};

export const honglu: CharacterDef = {
  id: 'honglu', name: 'Hong Lu', title: 'The House of Spiders: The Ring Nursefather', franchise: 'Limbus Company', color: '#f4f4f4',
  source: 'https://www.prydwen.gg/limbus-company/identities/the-house-of-spiders-the-ring-nursefather-hong-lu', official: true,
  description: "Artiste de l'art corporel de l'Anneau : il empile Bleed, Bind et effets négatifs, accumule du Corpus Ingredient (une Charge unique) pour dévoiler Artwork: Tibia, puis déchaîne une seule fois Closing Time.",
  hp: 248, speed: [4, 7], defense: 62, offense: 62, staggerThresholds: [50],
  res: { slash: 0.25, pierce: 1, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s22, s3, s32, evade, counter],
  statuses,
  resources: [
    { key: 'corpus', label: 'Corpus Ingredient', max: T.corpusMax, initial: T.corpusStart, color: '#d8506a', desc: 'Charge unique (Count). Consommé par S2/S3/contre.' },
    { key: 'corpusPot', label: 'Corpus Potency', max: 6, initial: 0, color: '#ff9fb0', desc: '+1 par 10 Count consommés. Potency 2 = Artwork: Tibia.' },
    { key: 'tableau', label: 'Viewing the Tableau', max: 21, initial: T.tableauStart, color: '#8c6bd6', desc: 'À 0 : Closing Time (S3-2) débloquée (1 fois).' },
  ],
  passives: [
    { id: 'magnum', icon: 'honglu_magnum.webp', name: 'Magnum Opus: Tibia', description: "Début : Corpus Ingredient de départ. Une compétence qui inflige des dégâts : +5 Corpus (+3 sur kill). 10 Count consommés cumulés = +1 Potency ; Potency ≥ 2 : Artwork: Tibia (Base Power +Potency max 3, +10 % dégâts, +1 Potency/Count de Bleed)." },
    { id: 'transcend', icon: 'honglu_transcend.webp', name: 'Transcend the Corpus', description: `Viewing the Tableau (${T.tableauStart}) : -${T.tableauPerSkill} quand il utilise une compétence (1×/tour), -${T.tableauPerTurn} en fin de tour. À 0 : Closing Time. Récupère une fois du premier Stagger.` },
    { id: 'maestro', icon: 'honglu_maestro.webp', name: "A Maestro's Critique", description: `Un coup infligeant un effet négatif rend ${T.maestroSpHeal} SP (3×/tour) ; à SP max : 1 Slash Damage Up au prochain tour.` },
    { id: 'support', icon: 'honglu_support.webp', name: 'Please, Do Stop Running and Be Seated (support)', description: "Fin de tour : 2 Offense Level Down et +1 Bleed Count (prochain tour) sur l'ennemi le plus rapide." },
  ],
  notes: [
    "Adapté PvP : Viewing the Tableau 21 → 12, +100 % solo de Closing Time → +50 %.",
    "Non reproduits (aucun allié 'Ring' / Faust dans le roster) : compétence 1-2 « My, How We Love the Flesh and the Blood », bonus de faction Ring.",
    "Corpus Ingredient est modélisé par des jauges (Count + Potency) plutôt que par un statut Charge.",
  ],
  hooks: {
    onSkillUsed(c: Ctx, sk: SkillRuntime) {
      const u = c.self;
      if (sk.def.kind === 'attack') {
        const art = u.statuses['artwork_tibia'];
        if (art) {
          sk.base += Math.min(T.artworkMaxBase, art.potency);
          sk.dmgBonus += T.artworkDmg;
        }
      }
      if (once(c, 'tableau')) c.addRes(u, 'tableau', -T.tableauPerSkill);
    },
    onHitDealt(c: Ctx, amount: number, victim: Unit, sk: SkillRuntime) {
      const u = c.self;
      if (amount > 0 && !sk.temp['corpusGain']) {
        sk.temp['corpusGain'] = 1;
        c.addRes(u, 'corpus', T.corpusPerHitSkill);
      }
      // Corpus Theater : se déclenche quand la cible gagne du Bleed.
      const th = victim.statuses['corpus_theater'];
      if (sk.temp['bleedGain'] && th && th.count > 0 && victim.alive) {
        sk.temp['bleedGain'] = 0;
        c.removeStatus(victim, 'corpus_theater', 0, 1);
        const roll = c.randInt(0, 2);
        if (roll === 0) c.addStatus(victim, 'bleed', 3, 0);
        else if (roll === 1) c.addStatus(victim, 'bind', 1, 0, { next: true });
        else c.addStatus(victim, 'defense_power_down', 1, 0);
        c.log('Corpus Theater se déclenche sur la cible !', 'status', { uid: victim.uid });
      }
      // A Maestro's Critique.
      if (sk.temp['inflicted'] && !sk.temp['maestro']) {
        if (u.flags['maestroTurn'] !== c.state.turn) {
          u.flags['maestroTurn'] = c.state.turn;
          u.flags['maestroN'] = 0;
        }
        if (Number(u.flags['maestroN']) < T.maestroPerTurn) {
          sk.temp['maestro'] = 1;
          u.flags['maestroN'] = Number(u.flags['maestroN']) + 1;
          if (u.sp >= 45) {
            if (once(c, 'maestro_dmg')) c.addStatus(u, 'slash_damage_up', 1, 0, { next: true });
          } else c.changeSp(u, T.maestroSpHeal, 'Maestro');
        }
      }
    },
    onKill(c: Ctx) {
      c.addRes(c.self, 'corpus', T.corpusPerKill);
    },
    onStagger(c: Ctx) {
      if (!c.self.flags['firstStagger']) {
        c.self.flags['firstStagger'] = true;
        c.self.flags['staggerRecover'] = true;
      }
    },
    onTurnEnd(c: Ctx) {
      const u = c.self;
      c.addRes(u, 'tableau', -T.tableauPerTurn);
      if (u.flags['staggerRecover'] && u.staggered) {
        u.staggered = false;
        u.staggerLeft = 0;
        u.flags['staggerRecover'] = false;
        c.log('Hong Lu se relève immédiatement du Stagger (Transcend the Corpus).', 'stagger', { uid: u.uid, recover: true });
      }
      const foes = c.enemiesOf(u);
      if (foes.length) {
        const f = [...foes].sort((a, b) => b.speed - a.speed)[0];
        c.addStatus(f, 'offense_level_down', 2, 0, { next: true });
        c.addStatus(f, 'bleed', 0, 1, { next: true });
      }
    },
  },
};

export type { BattleState };
