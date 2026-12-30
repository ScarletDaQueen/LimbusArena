import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  SIMON « THE DIGGER » — Tengen Toppa Gurren Lagann.
//  Forme humaine : faible au combat, mais la SPIRAL POWER monte très vite et SANS LIMITE.
//  Avec 100+ Spiral, sa DÉFENSE devient « Gurren Lagann ! » : il fusionne avec le robot (50 Spiral par tour).
//  En Gurren Lagann : attaques dévastatrices et passif DÉTERMINATION (monte lentement, buff infini).
// =====================================================================
export const SIMON_TUNING = {
  spiralMax: 999999, spiralStart: 20,
  turnGain: 25, hitGain: 6, hurtGain: 8, clashGain: 10, accel: 300, // gain x (1 + Spiral / accel)
  spiralDmg: 0.0005,   // les Clash de Simon sont plafonnés (clashCap)
                 // +0,05 % de dégâts par Spiral (100 = +5 %, 1000 = +50 %)
  humanDmg: -0.1,                   // forme humaine : il frappe mal
  glEnter: 100, glUpkeep: 50, glTaken: -0.25,
  detTurn: 1, detClash: 1, detDmg: 0.015, detCoinEvery: 10, detDrAt: 0.003, detDrCap: 0.4,
  s3Cost: 30, glS3Cost: 60, exCost: 100, ex2Cost: 200, ex2Det: 10,
  kaminaSpiral: 60, kaminaDet: 3,
  // Tengen Toppa (2e transformation) et Simon the Digger
  ttEnter: 500, ttUpkeep: 25, ttTaken: -0.35, ttDmg: 0.25, ttS3Cost: 60, ttExCost: 200, ttExSpiral: 100, ttExDet: 2, digAt: 1000, coreCost: 500,
};
const T = SIMON_TUNING;
const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const gl = (u: Unit): boolean => n(u, 'gl') > 0;
const tt = (u: Unit): boolean => n(u, 'tt') > 0;
const dig = (u: Unit): boolean => n(u, 'digger') > 0;
const sp = (u: Unit): number => u.res['spiral'] ?? 0;
const det = (u: Unit): number => u.res['det'] ?? 0;
/** Gain de Spiral accéléré : plus il en a, plus ça monte vite. */
const gain = (c: Ctx, base: number): void => { c.addRes(c.self, 'spiral', Math.round(base * (1 + sp(c.self) / T.accel))); };
const tgt = (c: Ctx): Unit => c.target as Unit;

// ------------------------------------------------------------------ forme humaine
const s1: SkillDef = {
  id: 'sim_s1', name: 'Drill Jab', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 2, target: 'single', available: (u) => !gl(u) && !dig(u),
  coins: [{}, {}],
  afterAttack(c) { gain(c, 8); },
  description: 'Petit coup de foreuse : 2 pièces perforantes faibles. Fait monter la Spiral (+8, accéléré).',
};
const s2: SkillDef = {
  id: 'sim_s2', name: 'Lagann Dive', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single', available: (u) => !gl(u) && !dig(u),
  coins: [{}, { onHead: (c) => gain(c, 10), headText: 'Spiral +10 (accéléré).' }],
  description: 'Il plonge sous la garde de l\'ennemi : 2 pièces perforantes. La dernière Head donne de la Spiral (+10, accéléré).',
};
const s3: SkillDef = {
  id: 'sim_s3', name: 'Believe in Yourself', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  cost: { res: 'spiral', amount: T.s3Cost }, costText: `${T.s3Cost} Spiral`,
  available: (u) => !gl(u) && !dig(u) && sp(u) >= T.s3Cost,
  coins: [{}, {}, {}],
  afterAttack(c) { c.addStatus(c.self, 'haste', 1, 0, { next: true }); c.addStatus(c.self, 'protection', 1, 0, { next: true }); },
  conditionText: `${T.s3Cost} Spiral. Forme humaine seulement.`,
  description: `« Crois en toi qui crois en moi ! » 3 pièces contondantes, puis +1 Haste et +1 Protection au prochain tour. Coûte ${T.s3Cost} Spiral.`,
};
const def: SkillDef = {
  id: 'sim_def', name: 'Dig Through', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'self', coins: [{}],
  available: (u) => !dig(u) && (gl(u) || sp(u) < T.glEnter),
  description: 'Il creuse pour esquiver (1 pièce). Parade réussie : +12 Spiral (accéléré).',
  onClashWin(c) { gain(c, 12); },
};
const combine: SkillDef = {
  id: 'sim_gl', name: 'Gurren Lagann !', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'self', coins: [{}], replaces: 'sim_def', unclashable: true,
  available: (u) => !gl(u) && !dig(u) && sp(u) >= T.glEnter,
  conditionText: `Remplace Dig Through avec ${T.glEnter}+ Spiral.`,
  description: `« Qui crois-tu que je suis ?! » Fusion avec Gurren Lagann. Forme active tant qu'il a assez de Spiral : elle consomme ${T.glUpkeep} Spiral au début de chaque tour. Dégâts subis ${T.glTaken * 100} %, ses compétences sont remplacées par celles du robot, et le passif DÉTERMINATION se met à monter.`,
  onUse(c) {
    c.self.flags['gl'] = 1;
    c.log('SIMON : « Gurren Lagann ! » — la fusion est complète !', 'info', { uid: c.self.uid });
  },
};

// ------------------------------------------------------------------ Gurren Lagann
const glS1: SkillDef = {
  id: 'sim_gs1', name: 'Gurren Drill Fist', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'single', replaces: 'sim_s1', available: (u) => gl(u) && !tt(u),
  coins: [{}, {}, {}, {}],
  conditionText: 'Remplace Drill Jab sous Gurren Lagann.',
  description: 'Le poing-foreuse du robot : 4 pièces perforantes puissantes.',
};
const glS2: SkillDef = {
  id: 'sim_gs2', name: 'Gurren Boomerang', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 4, target: 'single', replaces: 'sim_s2', available: (u) => gl(u) && !tt(u),
  coins: [{}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bind', 1, 0, { next: true }), headText: '1 Bind (prochain tour).' }],
  conditionText: 'Remplace Lagann Dive sous Gurren Lagann.',
  description: 'Les lames-boomerangs de Gurren : 3 pièces tranchantes, la dernière Head inflige 1 Bind (prochain tour).',
};
const glS3: SkillDef = {
  id: 'sim_gs3', name: 'Giga Drill Break', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 7, coinPower: 5, target: 'single', replaces: 'sim_s3',
  cost: { res: 'spiral', amount: T.glS3Cost }, costText: `${T.glS3Cost} Spiral`,
  available: (u) => gl(u) && !tt(u) && sp(u) >= T.glS3Cost,
  coins: [{}, {}, {}, {}, {}],
  conditionText: `Remplace Believe in Yourself sous Gurren Lagann (${T.glS3Cost} Spiral).`,
  description: `« GIGA DRILL... BREAAAK ! » 5 pièces perforantes très puissantes. Coûte ${T.glS3Cost} Spiral.`,
};
const glEx: SkillDef = {
  id: 'sim_gex', name: 'Giga Drill Breaker', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 1, target: 'single',
  cost: { res: 'spiral', amount: T.exCost }, costText: `${T.exCost} Spiral`,
  available: (u) => gl(u) && !tt(u) && sp(u) >= T.exCost && !n(u, 'gdbUsed'),
  onUse(c) { c.self.flags['gdbUsed'] = 1; },
  coins: [{}, {}, {}, {}],
  conditionText: `Sous Gurren Lagann. ${T.exCost} Spiral. UNE SEULE FOIS par combat.`,
  description: `Gurren Lagann tout entier devient une foreuse géante : 4 pièces perforantes (volontairement faibles). Utilisable UNE SEULE FOIS par combat. Coûte ${T.exCost} Spiral.`,
};
const ttForm: SkillDef = {
  id: 'sim_tt', name: 'Tengen Toppa Gurren Lagann !', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'pierce',
  basePower: 5, coinPower: 5, target: 'self', coins: [{}], replaces: 'sim_def', unclashable: true,
  available: (u) => gl(u) && !tt(u) && !dig(u) && sp(u) >= T.ttEnter,
  conditionText: `Sous Gurren Lagann avec ${T.ttEnter}+ Spiral.`,
  description: `« Qui crois-tu que je suis ?! » Gurren Lagann devient Tengen Toppa : ses compétences sont remplacées par des versions encore plus puissantes (+${T.ttDmg * 100} % de dégâts), dégâts subis ${T.ttTaken * 100} %. Coûte ${T.ttUpkeep} Spiral par tour (au lieu de ${T.glUpkeep}). Au-delà de ${T.digAt} Spiral, il abandonne la forme et devient Simon the Digger.`,
  onUse(c) {
    c.self.flags['tt'] = 1; c.self.flags['gl'] = 1;
    c.log('TENGEN TOPPA GURREN LAGANN !', 'info', { uid: c.self.uid });
  },
};
const ttS1: SkillDef = {
  id: 'sim_ts1', name: 'Tengen Toppa Drill Fist', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 7, coinPower: 5, target: 'single', replaces: 'sim_gs1', available: (u) => tt(u),
  coins: [{}, {}, {}, {}, {}],
  conditionText: 'Remplace Gurren Drill Fist sous Tengen Toppa.',
  description: 'Le poing-foreuse galactique : 5 pièces perforantes.',
};
const ttS2: SkillDef = {
  id: 'sim_ts2', name: 'Tengen Toppa Boomerang', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 8, coinPower: 5, target: 'single', replaces: 'sim_gs2', available: (u) => tt(u),
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bind', 2, 0, { next: true }), headText: '2 Bind (prochain tour).' }],
  conditionText: 'Remplace Gurren Boomerang sous Tengen Toppa.',
  description: 'Les lames cosmiques : 4 pièces tranchantes, la dernière Head inflige 2 Bind (prochain tour).',
};
const ttS3: SkillDef = {
  id: 'sim_ts3', name: 'Tengen Toppa Giga Drill Break', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 9, coinPower: 6, target: 'single', replaces: 'sim_gs3',
  cost: { res: 'spiral', amount: T.ttS3Cost }, costText: `${T.ttS3Cost} Spiral`,
  available: (u) => tt(u) && sp(u) >= T.ttS3Cost,
  coins: [{}, {}, {}, {}, {}, {}],
  conditionText: `Remplace Giga Drill Break sous Tengen Toppa (${T.ttS3Cost} Spiral).`,
  description: `6 pièces perforantes dévastatrices. Coûte ${T.ttS3Cost} Spiral.`,
};
const ttEx: SkillDef = {
  id: 'sim_tex', name: 'Tengen Toppa: Galaxy Drill', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 6, coinPower: 4, target: 'all', allAtOnce: true, replaces: 'sim_gex',
  cost: { res: 'spiral', amount: T.ttExCost }, costText: `${T.ttExCost} Spiral`,
  available: (u) => tt(u) && sp(u) >= T.ttExCost,
  coins: [{}, {}, {}, {}, {}],
  conditionText: `Remplace Giga Drill Breaker sous Tengen Toppa (${T.ttExCost} Spiral).`,
  description: `La galaxie devient une foreuse : 5 pièces perforantes sur TOUS les ennemis. Coûte ${T.ttExCost} Spiral, et après l'attaque Simon retombe à ${T.ttExSpiral} Spiral et ${T.ttExDet} Détermination.`,
  afterAttack(c) {
    const u = c.self;
    c.addRes(u, 'spiral', T.ttExSpiral - sp(u));
    c.addRes(u, 'det', T.ttExDet - det(u));
    c.log(`L'effort est colossal : Simon retombe à ${T.ttExSpiral} Spiral et ${T.ttExDet} Détermination.`, 'info', { uid: u.uid });
  },
};
// ---- Simon the Digger (au-delà de 1000 Spiral sous Tengen Toppa)
const core: SkillDef = {
  id: 'sim_core', name: 'Heaven-Piercing: Core Drill', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'pierce',
  basePower: 0, coinPower: 0, target: 'single', unclashable: true, coins: [],
  cost: { res: 'spiral', amount: T.coreCost }, costText: `${T.coreCost} Spiral`,
  available: (u) => dig(u) && sp(u) >= T.coreCost,
  conditionText: `Simon the Digger seulement. ${T.coreCost} Spiral.`,
  description: `LA technique unique de Simon the Digger : ONE-SHOT GARANTI sur une cible (non clashable). Ensuite, il repasse en Gurren Lagann. Coûte ${T.coreCost} Spiral.`,
  onUse(c) {
    const u = c.self; const t = c.target;
    u.flags['digger'] = 0; u.flags['gl'] = 1; u.flags['tt'] = 0; u.flags['digNext'] = 0;
    if (t && t.alive) {
      t.invulnerable = false;
      c.log(`« FORAGE DE L'IMPOSSIBLE ! » — ${c.def(t).name} est pulvérisé !`, 'info', { uid: t.uid });
      c.kill(t, u);
    }
    c.log('Simon repasse en Gurren Lagann.', 'info', { uid: u.uid });
  },
};
const hold: SkillDef = {
  id: 'sim_hold', name: 'Keep Digging!', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'pierce',
  basePower: 5, coinPower: 5, target: 'self', coins: [{}], replaces: 'sim_def', unclashable: true,
  available: (u) => dig(u),
  conditionText: 'Simon the Digger seulement.',
  description: 'Il refuse de s\'arrêter : il reprend la forme Tengen Toppa (sans one-shot) et continue d\'empiler de la Spiral. Le Digger ne revient que quand la Spiral a encore augmenté de 50 %.',
  onUse(c) {
    const u = c.self; u.flags['digger'] = 0; u.flags['tt'] = 1; u.flags['gl'] = 1;
    u.flags['digNext'] = Math.round(sp(u) * 1.5); // le Digger ne revient qu'à +50 % de Spiral
    c.log('Simon reste en TENGEN TOPPA : la Spiral continue de monter !', 'info', { uid: u.uid });
  },
};

function endForm(c: Ctx, why: string): void {
  const u = c.self;
  if (!gl(u)) return;
  u.flags['gl'] = 0; u.flags['tt'] = 0; u.flags['digger'] = 0;
  c.log(`Gurren Lagann se sépare (${why}).`, 'info', { uid: u.uid });
}

export const simon: CharacterDef = {
  id: 'simon', name: 'Simon', title: 'The Digger', franchise: 'Tengen Toppa Gurren Lagann', color: '#3b4f9a',
  source: 'Tengen Toppa Gurren Lagann (adaptation)', official: false,
  description: "Le Foreur au pendentif-foreuse. Faible tout seul, mais sa Spiral Power monte sans limite et de plus en plus vite. Avec 100 Spiral, il fusionne avec Gurren Lagann et sa Détermination le rend invincible.",
  clashCap: 20,
  hp: 777, speed: [3, 6], defense: 50, offense: 55, staggerThresholds: [50],
  res: { slash: 2, pierce: 0.25, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.85, envy: 1 },
  skills: [s1, s2, s3, def, combine, glS1, glS2, glS3, glEx, ttForm, ttS1, ttS2, ttS3, ttEx, core, hold],
  resources: [
    { key: 'spiral', label: 'Spiral', max: T.spiralMax, initial: T.spiralStart, color: '#43d17f', counter: true, unbounded: true, desc: `Sans limite. +${T.turnGain} par tour, +${T.hitGain} par coup, +${T.hurtGain} quand il est touché, +${T.clashGain} par Clash gagné, le tout multiplié par (1 + Spiral/${T.accel}). +${T.spiralDmg * 100} % de dégâts par Spiral.` },
    { key: 'det', label: 'Détermination', max: T.spiralMax, initial: 0, color: '#ffb020', counter: true, unbounded: true, desc: `Gurren Lagann seulement : +${T.detTurn} par tour, +${T.detClash} par Clash gagné. Sans limite : +${T.detDmg * 100} % de dégâts par stack, +1 Coin Power tous les ${T.detCoinEvery}.` },
  ],
  statuses: [],
  passives: [
    { id: 'spiral', icon: 'simon_spiral.webp', name: 'Spiral Power', description: `Sa Spiral augmente sans limite : +${T.turnGain} par tour, +${T.hitGain} par coup porté, +${T.hurtGain} quand il est blessé, +${T.clashGain} par Clash gagné, multiplié par (1 + Spiral/${T.accel}) : plus il en a, plus ça monte vite. +${T.spiralDmg * 100} % de dégâts par Spiral.` },
    { id: 'digger', icon: 'simon_digger.webp', name: 'The Digger', description: `Sous forme humaine, il frappe mal (${T.humanDmg * 100} % de dégâts) mais accumule la Spiral à toute vitesse.` },
    { id: 'combine', icon: 'simon_combine.webp', name: 'Gurren Lagann', description: `Avec ${T.glEnter}+ Spiral, sa défense devient « Gurren Lagann ! ». Elle coûte ${T.glUpkeep} Spiral à chaque début de tour : plus il a de Spiral, plus longtemps il tient. Il se sépare s'il tombe sous ${T.glUpkeep} Spiral. Dégâts subis ${T.glTaken * 100} % et compétences remplacées pendant la fusion.` },
    { id: 'tengen', icon: 'simon_tengen.webp', name: 'Tengen Toppa Gurren Lagann', description: `Sous Gurren Lagann avec ${T.ttEnter}+ Spiral, sa défense devient « Tengen Toppa Gurren Lagann ! » : une 2e transformation, +${T.ttDmg * 100} % de dégâts, ${T.ttTaken * 100} % de dégâts subis, compétences encore plus puissantes (${T.ttUpkeep} Spiral par tour). Au-delà de ${T.digAt} Spiral, il abandonne la forme et devient SIMON THE DIGGER : une seule technique, un ONE-SHOT GARANTI sur 1 cible (${T.coreCost} Spiral), puis retour en Gurren Lagann. S'il choisit la défense (Keep Digging!), il reste en Tengen Toppa et continue d'empiler la Spiral.` },
    { id: 'determination', icon: 'simon_determination.webp', name: 'Détermination', description: `Actif sous Gurren Lagann : +${T.detTurn} Détermination par tour et +${T.detClash} par Clash gagné (lent), mais SANS LIMITE. Chaque stack : +${T.detDmg * 100} % de dégâts, +${T.detDrAt * 100} % de réduction de dégâts (max ${T.detDrCap * 100} %), +1 Coin Power tous les ${T.detCoinEvery}. Les stacks restent après la fusion.` },
    { id: 'kamina', icon: 'simon_kamina.webp', name: "Kamina's Will", description: `Quand un allié tombe, Simon gagne +${T.kaminaSpiral} Spiral et +${T.kaminaDet} Détermination : « Qui crois-tu que je suis ?! »` },
  ],
  notes: ['Aucune limite de Spiral ni de Détermination : tout l\'enjeu est de survivre assez longtemps pour s\'envoler.'],
  hooks: {
    onTurnStart(c) {
      const u = c.self;
      gain(c, T.turnGain);
      if (gl(u)) {
        const up = tt(u) ? T.ttUpkeep : T.glUpkeep;
        if (sp(u) >= up) {
          c.addRes(u, 'spiral', -up);
          c.addRes(u, 'det', T.detTurn);
          if (tt(u) && sp(u) > (n(u, 'digNext') || T.digAt)) {
            u.flags['tt'] = 0; u.flags['gl'] = 0; u.flags['digger'] = 1;
            c.log('SIMON THE DIGGER : la transformation tombe... il ne lui reste qu\'une technique.', 'info', { uid: u.uid });
          }
        } else endForm(c, 'plus assez de Spiral');
      }
    },
    onHitDealt(c) { gain(c, T.hitGain); },
    onDamaged(c, amount) { if (amount > 0) gain(c, T.hurtGain); },
    onClashResult(c, _sk, won) {
      if (!won) return;
      gain(c, T.clashGain);
      if (gl(c.self)) c.addRes(c.self, 'det', T.detClash);
    },
    onAnyDeath(c, dead) {
      const u = c.self;
      if (!u.alive || dead.uid === u.uid || dead.team !== u.team) return;
      gain(c, T.kaminaSpiral); c.addRes(u, 'det', T.kaminaDet);
      c.log('Simon serre le poing : « Qui crois-tu que je suis ?! »', 'info', { uid: u.uid });
    },
    damageDealtMod(c) {
      const u = c.self;
      return sp(u) * T.spiralDmg + det(u) * T.detDmg + (tt(u) ? T.ttDmg : gl(u) ? 0 : dig(u) ? 0 : T.humanDmg);
    },
    coinPowerMod(c) { return Math.floor(det(c.self) / T.detCoinEvery); },
    damageTakenMod(c) {
      const u = c.self;
      return (tt(u) ? T.ttTaken : gl(u) ? T.glTaken : 0) - Math.min(T.detDrCap, det(u) * T.detDrAt);
    },
  },
};
