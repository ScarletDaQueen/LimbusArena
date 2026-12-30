import { GENERIC_STATUSES } from '../../engine/statusDefs';
import type { CharacterDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  GILGAMESH — King of Heroes.
//  - Trésors du roi : toutes ses attaques (sauf Enuma Elish) infligent un effet négatif ALÉATOIRE (2 Potency / 2 Count).
//  - Stagger → il se relève aussitôt et ouvre la Gate of Babylon : sa S2 devient « Gate of Babylon » (pose normale,
//    gros bonus de clash) et le passif « King of Heroes » s'active (Clash Power, Power Up et Defense Level Up chaque tour).
//  - Jauge EA (max 30) : S1 +5, S2 +10, S3 +15. À 30, Enuma Elish est OBLIGATOIRE : attaque unopposed / unclashable sur tous
//    les ennemis (25 % de leurs PV restants, 24 Rupture, 24 Bleed). « Pride of the only king » l'empêche d'agir 2 tours.
//  - Sa mort : son allié gagne 2 Power Up à chaque tour.
// =====================================================================
export const GIL_TUNING = {
  /** Effet aléatoire : Potency / Count. */
  fxPotency: 2, fxCount: 2,
  /** Jauge EA. */
  eaMax: 30, eaS1: 5, eaS2: 10, eaS3: 15,
  /** King of Heroes. */
  kingClash: 3, kingPowerUp: 1, kingDefUp: 1,
  /** Gate of Babylon : bonus de clash de la compétence. */
  gateClash: 8,
  /** Enuma Elish. */
  eaHpShare: 0.25, eaRupture: 24, eaBleed: 24, eaCount: 1,
  /** Pride of the only king : tours d'inaction après EA. */
  prideTurns: 2,
  /** Enkidu (Assist Defense). */
  enkiduBind: 6, enkiduParalyze: 3,
  /** Après sa mort : Power Up donné à l'allié chaque tour. */
  legacyPowerUp: 2,
};
const T = GIL_TUNING;

const gate = (u: Unit): boolean => !!u.flags['gate'];
const tgt = (c: Ctx): Unit => c.target as Unit;

/** Tous les débuffs génériques (aucun buff), sauf l'Étourdissement. */
const POOL: StatusDef[] = GENERIC_STATUSES.filter((s) => s.kind === 'debuff' && s.id !== 'stunned');

/** Applique un effet négatif aléatoire (2 Potency / 2 Count). Les effets d'un tour ne comptent que pour le tour suivant. */
function randomDebuff(c: Ctx, victim: Unit | null | undefined): void {
  if (!victim || !victim.alive) return;
  const st = POOL[c.randInt(0, POOL.length - 1)];
  if (st.usesCount) c.addStatus(victim, st.id, T.fxPotency, T.fxCount);
  else c.addStatus(victim, st.id, T.fxPotency, 0, { next: true });
  c.log(`Trésor du roi : ${victim.charId} subit ${st.name} ${T.fxPotency}${st.usesCount ? `/${T.fxCount}` : ''}.`, 'status', { uid: victim.uid });
}

const fx = () => ({ onHit: (c: Ctx) => randomDebuff(c, c.target), headText: 'Effet négatif aléatoire (2/2).' });

const s1: SkillDef = {
  id: 'gil_s1', name: 'Gate Spear', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'single', coins: [fx(), fx()],
  description: `Une lance d'énergie jaillit de la Gate : 2 pièces, chacune inflige un effet négatif aléatoire (${T.fxPotency}/${T.fxCount}). Jauge EA +${T.eaS1} (si la Gate est ouverte).`,
};
const s2: SkillDef = {
  id: 'gil_s2', name: 'Crimson Blade', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 3, target: 'single', coins: [fx(), fx(), fx()],
  description: `Une lame rouge : 3 pièces, chacune inflige un effet négatif aléatoire (${T.fxPotency}/${T.fxCount}). Jauge EA +${T.eaS2} (si la Gate est ouverte).`,
};
const s3: SkillDef = {
  id: 'gil_s3', name: 'Chain of Treasures', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 4, target: 'single', coins: [fx(), fx(), fx(), fx()],
  description: `Un enchaînement de trésors : 4 pièces, chacune inflige un effet négatif aléatoire (${T.fxPotency}/${T.fxCount}). Jauge EA +${T.eaS3} (si la Gate est ouverte).`,
};
const gateSkill: SkillDef = {
  id: 'gil_gate', name: 'Gate of Babylon', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 6, coinPower: 5, target: 'single', coins: [fx(), fx(), fx(), fx()],
  replaces: 'gil_s2', available: (u) => gate(u),
  conditionText: 'Disponible après le Stagger de Gilgamesh (la Gate est ouverte).',
  description: `Une pluie de trésors sans qu'il ne bouge : 4 pièces, chacune inflige un effet négatif aléatoire (${T.fxPotency}/${T.fxCount}). Clash Power +${T.gateClash}. Jauge EA +${T.eaS2}.`,
  onUse(_c, sk) { sk.clashPower += T.gateClash; },
};
/** Défense Assist : Enkidu enchaîne sur l'attaquant. */
const enkidu: SkillDef = {
  id: 'gil_def', name: 'Enkidu', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 6, target: 'self', coins: [{}],
  description: `Défense (1 pièce, Coin Power 6). Esquive réussie : Enkidu (Assist Defense) enchaîne sur l'attaquant et lui inflige ${T.enkiduBind} Bind et ${T.enkiduParalyze} Paralyze.`,
  conditionText: 'Défense.',
  onClashWin(c) {
    const a = c.target;
    if (!a || !a.alive) return;
    c.useFree(c.self, 'gil_enkidu', a);
  },
};
const enkiduHit: SkillDef = {
  id: 'gil_enkidu', name: 'Enkidu — Chains of Heaven', slot: 'hidden', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single', weight: 1, available: () => false,
  coins: [
    { onHit: (c) => { c.addStatus(tgt(c), 'bind', T.enkiduBind, 0, { next: true }); randomDebuff(c, c.target); }, headText: `${T.enkiduBind} Bind.` },
    { onHit: (c) => { c.addStatus(tgt(c), 'paralyze', T.enkiduParalyze, 0, { next: true }); randomDebuff(c, c.target); }, headText: `${T.enkiduParalyze} Paralyze.` },
  ],
  description: `Contre d'Assist Defense (déclenché par l'esquive). ${T.enkiduBind} Bind et ${T.enkiduParalyze} Paralyze sur l'attaquant (prochain tour).`,
  conditionText: 'Déclenché après une esquive réussie.',
};
const enuma: SkillDef = {
  id: 'gil_ex', name: 'Enuma Elish', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, priority: true, coins: [],
  forced: (u) => gate(u) && (u.res['ea'] ?? 0) >= T.eaMax,
  available: (u) => gate(u) && (u.res['ea'] ?? 0) >= T.eaMax,
  cost: { res: 'ea', amount: T.eaMax }, costText: `${T.eaMax} EA`, conditionText: `${T.eaMax} EA : OBLIGATOIRE dès que la jauge est pleine.`,
  description: `ULTIME, unopposed et unclashable : touche TOUS les adversaires. ${T.eaHpShare * 100} % de leurs PV restants, ${T.eaRupture} Rupture, ${T.eaBleed} Bleed (Count ${T.eaCount}). Ensuite « Pride of the only king » : Gilgamesh ne peut pas agir pendant ${T.prideTurns} tours.`,
  onUse(c) {
    c.setRes(c.self, 'ea', 0);
    c.log('ENUMA ELISH !', 'ultimate', { uid: c.self.uid });
    for (const e of c.enemiesOf(c.self)) {
      if (!e.alive) continue;
      c.damageFixed(e, Math.floor(e.hp * T.eaHpShare), c.self, 'Enuma Elish');
      if (!e.alive) continue;
      c.addStatus(e, 'rupture', T.eaRupture, T.eaCount);
      c.addStatus(e, 'bleed', T.eaBleed, T.eaCount);
    }
    c.addStatus(c.self, 'pride_king', 1, T.prideTurns, { next: true });
  },
};

// ---------------------------------------------------------------------
//  Statuts uniques
// ---------------------------------------------------------------------
const prideKing: StatusDef = {
  id: 'pride_king', name: 'Pride of the only king', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: 9,
  desc: "Gilgamesh ne peut pas agir (Count = tours restants).",
  onTurnEnd(c, owner) { c.removeStatus(owner, 'pride_king', 0, 1); },
};
const legacy: StatusDef = {
  id: 'gil_legacy', name: "Legacy of the King", kind: 'buff', usesPotency: false, usesCount: false,
  desc: `Gilgamesh est tombé : à chaque tour, +${T.legacyPowerUp} Power Up.`,
  onTurnStart(c, owner) { c.addStatus(owner, 'power_up', T.legacyPowerUp, 0); },
};

// ---------------------------------------------------------------------
//  Personnage
// ---------------------------------------------------------------------
const chargeEa = (c: Ctx, sk: SkillRuntime): void => {
  if (!gate(c.self)) return;
  const slot = sk.def.slot;
  const gain = slot === 's1' ? T.eaS1 : slot === 's2' ? T.eaS2 : slot === 's3' ? T.eaS3 : 0;
  if (gain) c.addRes(c.self, 'ea', gain);
};

export const gilgamesh: CharacterDef = {
  id: 'gilgamesh', name: 'Gilgamesh', title: 'King of Heroes', franchise: 'Fate', color: '#e8c04a',
  source: 'Création originale', official: false,
  description: "Le roi des héros. Chaque coup porte un effet négatif aléatoire. Quand on le fait plier, la Gate of Babylon s'ouvre : son clash devient écrasant et sa jauge EA se remplit jusqu'à l'inévitable Enuma Elish.",
  hp: 230, speed: [3, 6], defense: 56, offense: 60, staggerThresholds: [50],
  res: { slash: 1, pierce: 0.25, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [s1, s2, gateSkill, s3, enkidu, enkiduHit, enuma],
  resources: [
    { key: 'ea', label: 'EA', max: T.eaMax, initial: 0, color: '#ffcf4a', desc: `S1 +${T.eaS1}, S2 +${T.eaS2}, S3 +${T.eaS3} (Gate ouverte). À ${T.eaMax} : Enuma Elish obligatoire.` },
  ],
  statuses: [prideKing, legacy],
  passives: [
    { id: 'treasures', name: 'Treasures of the King', icon: 'treasures.webp', description: `Toutes ses attaques, sauf Enuma Elish, infligent à chaque pièce qui touche un effet négatif aléatoire (${T.fxPotency} Potency, ${T.fxCount} Count) : Bleed, Burn, Rupture, Tremor, Sinking, Bind, Paralyze, Fragile, etc. Jamais de buff.` },
    { id: 'gate', name: 'Gate of Babylon', icon: 'gate.webp', description: "Quand Gilgamesh est mis en Stagger, il se relève immédiatement et débloque la Gate : sa S2 devient « Gate of Babylon » (il reste en pose normale pour la lancer) et le passif King of Heroes s'active." },
    { id: 'king', name: 'King of Heroes', icon: 'king.webp', description: `(Gate ouverte) +${T.kingClash} Clash Power, ${T.kingPowerUp} Power Up et ${T.kingDefUp} Defense Level Up à chaque tour. Débloque la jauge EA (S1 +${T.eaS1}, S2 +${T.eaS2}, S3 +${T.eaS3}) : à ${T.eaMax}, Enuma Elish est obligatoire, puis « Pride of the only king » : ${T.prideTurns} tours sans agir.` },
    { id: 'legacy', name: 'Legacy of the King', icon: 'legacy.webp', description: `À sa mort, son allié gagne ${T.legacyPowerUp} Power Up à chaque tour, pour le reste du combat.` },
  ],
  notes: [
    "Enkidu (défense) : une esquive réussie déclenche l'Assist Defense : 6 Bind et 3 Paralyze sur l'attaquant.",
    "Enuma Elish ignore le clash : les adversaires ne peuvent que l'encaisser. Le coût : deux tours sans pouvoir agir.",
  ],
  hooks: {
    onTurnStart(c) {
      if (!gate(c.self)) return;
      c.addStatus(c.self, 'power_up', T.kingPowerUp, 0);
      c.addStatus(c.self, 'defense_level_up', T.kingDefUp, 0);
    },
    onSkillUsed(c, sk) {
      if (gate(c.self)) sk.clashPower += T.kingClash;
      chargeEa(c, sk);
    },
    onStagger(c) {
      const u = c.self;
      if (gate(u)) return;
      // Il se relève aussitôt : la Gate s'ouvre.
      u.staggered = false;
      u.staggerLeft = 0;
      c.setFlag(u, 'gate', true);
      c.log('Gilgamesh se relève : la GATE OF BABYLON s\'ouvre ! (King of Heroes)', 'ultimate', { uid: u.uid, gate: true });
    },
    onLethal(c) {
      // Sa mort : son allié reçoit 2 Power Up à chaque tour.
      for (const a of c.alliesOf(c.self)) if (a.alive && a.uid !== c.self.uid) c.addStatus(a, 'gil_legacy', 1, 0);
      return false;
    },
  },
};
