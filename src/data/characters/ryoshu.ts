import { RES } from '../../engine/types';
import type { CharacterDef, CoinDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  RYOSHU — [Blade of the House of Spiders]  (kit OFFICIEL, source : Prydwen)
//  Skills : Tripleslash, Tripleslash-Echoshear, Rend Space, Rend Space-Echoshear,
//  Inevitable Termination, Slay the Heavens (Tiansha), String Connection, Phantom Step.
//
//  Conventions de cette implémentation :
//   - « Inflict X Bleed/Burn » = X Potency + 1 Count ; « +N Count » = Count seul.
//   - Les gauges Entanglement / String Severance / Dihui Star's Blade sont des
//     ressources (jauges visibles dans l'UI) ; Bladetrail, Phantom Trace, Shin - Dihui
//     Star et Entangled Life sont des statuts uniques.
//
//  ADAPTATIONS PvP 2v2 (toutes configurables dans RYOSHU_TUNING) :
//   1. « Transfert des dégâts vers l'allié HoS » : seule une part (transferShare) des dégâts
//      reçus est rendue (soin) à Ryoshu et infligée en dégâts fixes à l'allié House of Spiders
//      vivant au plus bas % de PV. Pas d'allié HoS = pas de transfert.
//   2. Tiansha ne tue PAS automatiquement : déclenché par Phantom Step en fin de tour sur un
//      allié HoS (une fois par allié), il inflige tianshaAllyPct de ses PV max en dégâts fixes.
//   3. Pas de « Skill Slot » ni de Substitute/Return en 2v2 : l'effet « +1 slot » est omis.
//   4. String Connection : le retrait du seuil de Stagger est omis (immunité au Stagger
//      trop forte en PvP) ; remplacé par la réduction de dégâts de Shin - Dihui Star.
//   5. Seuls les HoS présents dans le jeu (rodion, yisang, honglu, outis) donnent des
//      effets « Saikai » à leur mort.
//   Limite connue : les attaques gratuites (Termination, String Connection, Tiansha) comptent
//   dans la chaîne de Résonance de l'équipe (moteur).
// =====================================================================

export const RYOSHU_TUNING = {
  hos: ['rodion', 'yisang', 'honglu', 'outis'] as string[],
  // --- Saikai / transfert ---
  transferShare: 0.5,
  lastStand: true,
  entCapBase: 3,
  entCapPerHos: 3, // +1 plafond par tranche de 3 HoS dans l'équipe (Ryoshu comprise)
  severanceReduction: 0.1, // réduction de dégâts subis par stack de String Severance
  // --- Tiansha (adapté) ---
  tianshaEnabled: true,
  tianshaAllyPct: 0.35,
  tianshaSp: 15,
  tianshaDihui: 20,
  // --- Dihui Star's Blade ---
  dihuiNeeded: 50,
  dihuiPerTurnCap: 25,
  maxEchoRaises: 2,
  // --- Divers ---
  excessWeightDmg: 0.3,
  echoExcessWeightDmg: 0.5,
  phantomTraceDmg: 0.05,
  shinReduction: 0.15,
  entangledLifePer: 10, // 1 % de dégâts par tranche de 10 (max 20 %)
};
const T = RYOSHU_TUNING;

const isHos = (u: Unit) => T.hos.includes(u.charId);
const hosAllies = (c: Ctx): Unit[] => c.alliesOf(c.self).filter((a) => a.uid !== c.self.uid && isHos(a));
const burnBleed = (u: Unit | null) => (u?.statuses['burn']?.potency ?? 0) + (u?.statuses['bleed']?.potency ?? 0);
const ent = (c: Ctx) => c.getRes(c.self, 'entanglement');

function addEnt(c: Ctx, n: number): void {
  const cap = Number(c.flag(c.self, 'entCap') ?? T.entCapBase);
  c.setRes(c.self, 'entanglement', Math.min(cap, ent(c) + n));
}
function poise(c: Ctx, p: number, cnt = 0): void {
  if (p > 0 && cnt === 0 && c.count(c.self, 'poise') === 0) cnt = 1; // Poise sans Count s'évanouit
  c.addStatus(c.self, 'poise', p, cnt);
}
function trail(c: Ctx, n: number, to: Unit | null = c.target): void {
  if (!to || n <= 0) return;
  c.addStatus(to, 'bladetrail', n);
  const f = c.self.flags;
  if (f['dihuiTurn'] !== c.state.turn) {
    f['dihuiTurn'] = c.state.turn;
    f['dihuiGain'] = 0;
  }
  const g = Math.max(0, Math.min(n, T.dihuiPerTurnCap - Number(f['dihuiGain'])));
  if (g > 0) {
    f['dihuiGain'] = Number(f['dihuiGain']) + g;
    c.addRes(c.self, 'dihui', g);
  }
}
/** Dégâts Slash supplémentaires = frac × dégâts finaux de la pièce. */
function extra(c: Ctx, frac: number, label: string): void {
  const v = Math.round(c.amount * frac);
  if (v > 0 && c.target?.alive) c.damageFixed(c.target, v, c.self, label, { type: 'slash' });
}
const inflict = (c: Ctx, id: string, p: number, cnt = 1): void => {
  if (c.target) c.addStatus(c.target, id, p, cnt);
};
/** Passif « Afterimage Reverberation » : un critique avec une Base Skill pose 1 Bladetrail. */
const baseCrit = (c: Ctx): void => trail(c, 1);

function baseOnUse(c: Ctx, sk: SkillRuntime): void {
  if (c.potency(c.self, 'poise') >= 6) for (const k of sk.coins) k.power += 1;
  sk.finalPower += Math.min(2, Math.floor(burnBleed(c.target) / 6));
  poise(c, 0, 3);
}

// ---------------------------------------------------------------------
//  Compétences
// ---------------------------------------------------------------------
const s1: SkillDef = {
  id: 'ryoshu_s1', name: 'Tripleslash [三連]', slot: 's1', sin: 'lust', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'single',
  description: "3 Coins. Gagne du Poise, pose Bleed/Burn sur critique et Bladetrail sur la 3e pièce (plus Entanglement).",
  conditionText: 'Poise ≥ 6 : Coin Power +1. Final Power +1 par 6 (Burn+Bleed) sur la cible (max 2).',
  onUse: baseOnUse,
  coins: [
    {
      headText: '+1 Poise (Hit). Crit : +2 Bleed Count.',
      onHit: (c) => poise(c, 1),
      onCrit: (c) => { inflict(c, 'bleed', 0, 2); baseCrit(c); },
    },
    {
      headText: '+2 Poise (Hit). Crit : +1 Burn Count.',
      onHit: (c) => poise(c, 2),
      onCrit: (c) => { inflict(c, 'burn', 0, 1); baseCrit(c); },
    },
    {
      headText: '+2 Poise, 2 Bladetrail (+ Entanglement, max 4). Crit : 2 Bleed et Slash +2 %×Entanglement.',
      onHit: (c) => { poise(c, 2); trail(c, 2 + Math.min(4, ent(c))); },
      onCrit: (c) => { inflict(c, 'bleed', 2); extra(c, (ent(c) * 2) / 100, 'Tripleslash'); baseCrit(c); },
    },
  ],
};

const s2: SkillDef = {
  id: 'ryoshu_s2', name: 'Tripleslash - Echoshear [三連 - 殘]', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single',
  description: '3 Coins. Poise, Burn et Bleed ; chaque critique inflige du Slash supplémentaire selon Entanglement.',
  conditionText: 'Poise ≥ 6 : Coin Power +1. Final Power +1 par 6 (Burn+Bleed) (max 2).',
  onUse: baseOnUse,
  coins: [
    { headText: '+2 Poise. Crit : 1 Bleed.', onHit: (c) => poise(c, 2), onCrit: (c) => { inflict(c, 'bleed', 1); extra(c, (ent(c) * 3) / 100, 'Echoshear'); baseCrit(c); } },
    { headText: '2 Burn. Crit : 1 Bleed.', onHit: (c) => inflict(c, 'burn', 2), onCrit: (c) => { inflict(c, 'bleed', 1); extra(c, (ent(c) * 3) / 100, 'Echoshear'); baseCrit(c); } },
    { headText: '2 Burn. Crit : 2 Bleed.', onHit: (c) => inflict(c, 'burn', 2), onCrit: (c) => { inflict(c, 'bleed', 2); extra(c, (ent(c) * 3) / 100, 'Echoshear'); baseCrit(c); } },
  ],
};

/** Applique l'« atk weight » : excès de poids par rapport au nombre de cibles = bonus de dégâts. */
function weightBonus(c: Ctx, sk: SkillRuntime, weight: number, per: number): void {
  const enemies = c.enemiesOf(c.self).length;
  const targets = sk.hitsAll ? enemies : 1;
  sk.dmgBonus += per * Math.max(0, weight - targets);
}

const s3: SkillDef = {
  id: 'ryoshu_s3', name: 'Rend Space [空間斬]', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 10, coinPower: 12, target: 'single',
  description: "1 Coin. Gros coup de Slash qui consume Burn/Bleed. Avec 2+ Entanglement il touche aussi la 2e cible.",
  conditionText: 'Base Power +1 par 6 (Burn+Bleed) (max 5). Final Power +1 par 4 Poise (max 5). +5 % dégâts par Entanglement. +1 poids par 2 Entanglement (max 3).',
  onUse(c, sk) {
    const e = ent(c);
    sk.base += Math.min(5, Math.floor(burnBleed(c.target) / 6));
    sk.finalPower += Math.min(5, Math.floor(c.potency(c.self, 'poise') / 4));
    sk.dmgBonus += 0.05 * e;
    sk.offenseLevelBonus += 2;
    const weight = 1 + Math.min(2, Math.floor(e / 2));
    if (weight >= 2 && c.enemiesOf(c.self).length >= 2) sk.hitsAll = true;
    weightBonus(c, sk, weight, T.excessWeightDmg);
    poise(c, 5);
  },
  afterAttack(c) {
    trail(c, ent(c) + 10);
  },
  coins: [
    {
      headText: '3 Bleed, 3 Burn, puis active Burn et Bleed (-1 Count). Crit : +50 % et Slash +4 %×Entanglement.',
      onHit(c) {
        inflict(c, 'bleed', 3);
        inflict(c, 'burn', 3);
        if (c.target) { c.activateStatus(c.target, 'burn'); c.activateStatus(c.target, 'bleed'); }
      },
      onCrit(c) { extra(c, 0.5, 'Rend Space'); extra(c, (ent(c) * 4) / 100, 'Rend Space'); },
    },
  ],
};

const s32Coin1: CoinDef = {
  headText: '+1 Poise Count, 1 Burn, 1 Bleed.',
  onHit(c) { poise(c, 0, 1); inflict(c, 'burn', 1); inflict(c, 'bleed', 1); },
};
const s32: SkillDef = {
  id: 'ryoshu_s32', name: 'Rend Space - Echoshear [空間斬 - 殘]', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 16, coinPower: 1, target: 'all', weight: 3, replaces: 'ryoshu_s3',
  description: "Remplace Rend Space quand Dihui Star's Blade a atteint 50 (après String Connection). Frappe tous les ennemis. Chaque String Severance retire 1 Base Power et ajoute 1 pièce.",
  conditionText: "Disponible après String Connection tant que Dihui Star's Blade ≥ 50 (consomme 50).",
  available: (u) => u.flags['echoReady'] === true,
  onUse(c, sk) {
    const sev = c.getRes(c.self, 'severance');
    for (let i = 0; i < sev; i++) {
      const f = sk.coins[0];
      sk.coins.unshift({ index: 0, def: f.def, power: f.power, unbreakable: false, dmgBonus: f.dmgBonus });
    }
    sk.coins.forEach((k, i) => (k.index = i));
    sk.base = Math.max(1, sk.base - sev);
    sk.coins[sk.coins.length - 1].power += ent(c);
    sk.offenseLevelBonus += 3;
    weightBonus(c, sk, 3, T.echoExcessWeightDmg);
    c.setFlag(c.self, 'echoUsed', true);
  },
  coins: [
    s32Coin1,
    {
      headText: 'Consomme tout le Bladetrail (Slash +Bladetrail/10 %). Crit : +30 %, Slash +4 %×Entanglement, active Burn et Bleed.',
      onHit(c) {
        const bt = c.potency(c.target as Unit, 'bladetrail');
        if (bt > 0 && c.target) {
          c.clearStatus(c.target, 'bladetrail');
          extra(c, bt / 10 / 100, 'Bladetrail');
        }
      },
      onCrit(c) {
        extra(c, 0.3, 'Echoshear');
        extra(c, (ent(c) * 4) / 100, 'Echoshear');
        if (c.target) { c.activateStatus(c.target, 'burn'); c.activateStatus(c.target, 'bleed'); }
      },
    },
  ],
};

const s12: SkillDef = {
  id: 'ryoshu_s12', name: 'Slay the Heavens - Tiansha [天殺]', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 16, coinPower: 2, target: 'single', unclashable: true,
  description: "Déclenchée par Phantom Step en fin de tour sur un allié House of Spiders (1×/allié). ADAPTATION : l'allié subit tianshaAllyPct de ses PV max (dégâts fixes, pas de mort automatique). Ryoshu gagne SP, Dihui Star's Blade, Entanglement et Entangled Life.",
  conditionText: 'Non sélectionnable. Nécessite un allié House of Spiders vivant.',
  available: () => false,
  onUse(c, sk) {
    if (c.target && c.target.team === c.self.team) {
      // Aucun dégât « normal » : les dégâts sont fixes (voir onHit).
      sk.base = -99;
      sk.coins[0].power = 0;
    }
  },
  coins: [
    {
      headText: 'Allié HoS : dégâts fixes, +SP, +20 Dihui, +1 Entanglement, Entangled Life.',
      onHit(c) {
        const t = c.target;
        if (!t || t.team !== c.self.team) return;
        const dmg = Math.round(t.maxHp * T.tianshaAllyPct);
        c.damageFixed(t, dmg, c.self, 'Tiansha', { type: 'slash' });
        c.changeSp(c.self, T.tianshaSp, 'Tiansha');
        c.addRes(c.self, 'dihui', T.tianshaDihui);
        addEnt(c, 1);
        c.addStatus(c.self, 'entangled_life', dmg);
      },
    },
  ],
};

const s22: SkillDef = {
  id: 'ryoshu_s22', name: 'Inevitable Termination [必然殺]', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 10, coinPower: 4, target: 'single', unclashable: true,
  description: "Attaque gratuite (unopposed) lancée avant une Base Skill contre la cible marquée par Phantom Trace. Active Burn, pose Bladetrail ; Slash Fragility sur critique.",
  conditionText: 'Non sélectionnable : déclenchée par Phantom Trace (1×/tour).',
  available: () => false,
  onUse: (c) => poise(c, 0, 1),
  afterAttack(c) {
    if (c.target) c.clearStatus(c.target, 'phantom_trace');
  },
  coins: [
    {
      headText: '2 Bladetrail (+Entanglement max 4), active Burn (-1 Count). Crit : +30 % et 1 Slash Fragility.',
      onHit(c) {
        trail(c, 2 + Math.min(4, ent(c)));
        if (c.target) c.activateStatus(c.target, 'burn');
      },
      onCrit(c) {
        extra(c, 0.3, 'Termination');
        if (c.target) c.addStatus(c.target, 'slash_fragility', 1, 0, { next: true });
      },
    },
  ],
};

const s33: SkillDef = {
  id: 'ryoshu_s33', name: 'Rend Space - String Connection [空間斬 - 緣]', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 14, coinPower: 3, target: 'all', unclashable: true, weight: 5,
  description: "Se déclenche seule en fin de tour quand Dihui Star's Blade atteint 50 (1×/partie). Frappe tous les ennemis ; donne Shin - Dihui Star.",
  conditionText: "Automatique : Dihui Star's Blade ≥ 50.",
  available: () => false,
  onUse(c) {
    poise(c, 5);
    c.addStatus(c.self, 'shin_dihui', 1, 0, { set: true });
  },
  coins: [
    {
      headText: '5 Burn, 2 Bleed.',
      onHit(c) { inflict(c, 'burn', 5); inflict(c, 'bleed', 2); },
    },
    { headText: 'Active Burn (-1 Count).', onHit(c) { if (c.target) c.activateStatus(c.target, 'burn'); } },
  ],
};

const dodge: SkillDef = {
  id: 'ryoshu_dodge', name: 'Phantom Step [殘像步]', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 10, target: 'self',
  description: "Esquive. Combat Start : +3 Poise Count. Esquive réussie : +1 Poise (3×/tour). En fin de tour, déclenche Tiansha sur un allié House of Spiders (adapté).",
  conditionText: 'Aucun coût.',
  coins: [{ headText: 'Esquive réussie : +1 Poise.' }],
  onUse(c) {
    poise(c, 0, 3);
    if (T.tianshaEnabled) c.setFlag(c.self, 'tianshaPending', true);
  },
  onClashWin(c) {
    const n = Number(c.flag(c.self, 'dodgePoise') ?? 0);
    if (n < 3) {
      c.setFlag(c.self, 'dodgePoise', n + 1);
      poise(c, 1);
    }
  },
};

// ---------------------------------------------------------------------
//  Statuts uniques
// ---------------------------------------------------------------------
const statuses: StatusDef[] = [
  {
    id: 'bladetrail', name: 'Bladetrail [Afterimage]', kind: 'debuff', usesPotency: true, usesCount: false, maxPotency: 99,
    desc: "Pose par Ryoshu : +1 % de dégâts Slash subis par Potency (max 10 %). Diminue de moitié en fin de tour.",
    onTurnEnd(c, owner, s) {
      const left = Math.floor(s.potency / 2);
      if (left <= 0) c.clearStatus(owner, 'bladetrail');
      else s.potency = left;
    },
  },
  {
    id: 'phantom_trace', name: 'Phantom Trace', kind: 'debuff', usesPotency: true, usesCount: false, oneTurn: true, maxPotency: 1,
    desc: "Marque la cible : +5 % de dégâts de Ryoshu ; sa prochaine Base Skill sur cette cible déclenche Inevitable Termination avant, et ses pièces deviennent Unbreakable.",
  },
  {
    id: 'shin_dihui', name: 'Shin (心) - Dihui Star [地慧星]', kind: 'buff', usesPotency: true, usesCount: false, maxPotency: 1,
    desc: "Base Skill : +2 Haste (prochain tour), +2 Poise Potency, +1 Poise Count. Réduit les dégâts subis de 15 %.",
  },
  {
    id: 'entangled_life', name: 'Entangled Life [羅生]', kind: 'buff', usesPotency: true, usesCount: false, maxPotency: 9999,
    desc: 'Dégâts de Ryoshu +1 % par 10 Potency (max 20 %).',
  },
];

// ---------------------------------------------------------------------
//  Personnage
// ---------------------------------------------------------------------
export const ryoshu: CharacterDef = {
  id: 'ryoshu', name: 'Ryoshu', title: 'Blade of the House of Spiders', franchise: 'Limbus Company', color: '#2f6fe0',
  source: 'https://www.prydwen.gg/limbus-company/identities/blade-of-the-house-of-spiders-ryoshu', official: true,
  description: "La lame de la House of Spiders. Poise et critiques, Burn/Bleed, Bladetrail pour charger Dihui Star's Blade, Entanglement qui amplifie chaque critique. Plus ses alliés HoS tombent, plus elle est puissante.",
  hp: 248, speed: [4, 7], defense: 62, offense: 62, staggerThresholds: [50],
  res: { slash: RES.ineffective, pierce: RES.fatal, blunt: RES.normal },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, s32, dodge, s12, s22, s33],
  resources: [
    { key: 'entanglement', label: 'Entanglement', max: 6, initial: 0, color: '#d4a017', desc: 'Amplifie les critiques et les dégâts de Rend Space. Plafond relevé par les HoS de l\'équipe.' },
    { key: 'severance', label: 'String Severance', max: 4, initial: 0, color: '#8e8e93', desc: 'Réduction de dégâts ; +1 pièce sur Rend Space - Echoshear.' },
    { key: 'dihui', label: "Dihui Star's Blade", max: 50, initial: 0, color: '#b03a9c', desc: '50 = String Connection automatique puis Rend Space - Echoshear.' },
  ],
  statuses,
  passives: [
    { id: 'saikai', icon: 'ryoshu_saikai.webp', name: 'Saikai [再会]', description: "Les dégâts reçus sont en partie transférés à l'allié HoS le plus faible (part configurable). Une fois par partie, ne tombe pas sous 1 PV et devient invincible jusqu’à la fin du tour. Mort d'un allié HoS : +1 Entanglement, +1 String Severance et un bonus propre (Yi Sang : dernière pièce Unbreakable +10 % ; Hong Lu : +1 Haste, +1 Clash Power, +10 % dégâts ; Outis : -20 % dégâts subis et Offense Level Up quand touchée ; Rodion : +10 % dégâts contre Shield)." },
    { id: 'afterimage', icon: 'ryoshu_afterimage.webp', name: 'Spacetime Afterimage Collapse', description: "Début de tour : Phantom Trace sur un ennemi au hasard. Base Skill sur cette cible : Inevitable Termination avant, toutes les pièces Unbreakable, Final Power +1, +1 Entanglement (1×/tour)." },
    { id: 'dihui', icon: 'ryoshu_dihui.webp', name: 'Dihui Star [地慧星]', description: "À 50 Dihui Star's Blade : String Connection automatique en fin de tour (1×/partie), puis Rend Space - Echoshear devient disponible." },
    { id: 'reverb', icon: 'ryoshu_reverb.webp', name: 'Afterimage Reverberation', description: 'Critique avec une Base Skill : +1 Bladetrail. Plus de 20 Poise : bonus de dégâts critiques.' },
  ],
  notes: [
    "Adaptation PvP : Tiansha n'élimine plus l'allié automatiquement (voir RYOSHU_TUNING.tianshaAllyPct).",
    'Le transfert de dégâts vers un allié HoS ne concerne que la part transferShare.',
  ],
  hooks: {
    onBattleStart(c) {
      const u = c.self;
      const n = c.state.units.filter((x) => x.team === u.team && (x.uid === u.uid || isHos(x))).length;
      u.flags['entCap'] = Math.min(6, T.entCapBase + Math.floor(n / T.entCapPerHos));
      u.flags['echoRaises'] = 0;
    },
    onTurnStart(c) {
      const u = c.self;
      u.flags['dodgePoise'] = 0;
      u.flags['outisHits'] = 0;
      const foes = c.enemiesOf(u);
      if (foes.length) c.addStatus(foes[c.randInt(0, foes.length - 1)], 'phantom_trace', 1, 0, { set: true });
      if (u.flags['honglu']) {
        c.addStatus(u, 'haste', 1);
        c.addStatus(u, 'clash_power_up', 1);
      }
      if (c.potency(u, 'poise') - 20 >= 10) c.addStatus(u, 'crit_damage_up', 1);
    },
    onSkillUsed(c, sk) {
      const id = sk.def.id;
      if (id !== 'ryoshu_s1' && id !== 'ryoshu_s2') return;
      const u = c.self;
      if (u.flags['yisangDead'] && sk.coins.length) {
        const last = sk.coins[sk.coins.length - 1];
        last.unbreakable = true;
        last.dmgBonus += 0.1;
      }
      if (u.statuses['shin_dihui']) {
        c.addStatus(u, 'haste', 2, 0, { next: true });
        c.addStatus(u, 'poise', 2, 1);
      }
      const t = c.target;
      if (t && t.statuses['phantom_trace'] && u.flags['ptTurn'] !== c.state.turn) {
        u.flags['ptTurn'] = c.state.turn;
        for (const k of sk.coins) k.unbreakable = true;
        sk.finalPower += 1;
        addEnt(c, 1);
        c.useFree(u, 'ryoshu_s22', t);
      }
    },
    onHitDealt(_c, _amount, _victim, sk) {
      sk.temp['hits'] = (sk.temp['hits'] ?? 0) + 1;
    },
    damageDealtMod(c, victim, sk) {
      const u = c.self;
      let m = 0;
      m += Math.min(10, victim.statuses['bladetrail']?.potency ?? 0) / 100;
      if (victim.statuses['phantom_trace']) m += T.phantomTraceDmg;
      m += Math.min(20, Math.floor((u.statuses['entangled_life']?.potency ?? 0) / T.entangledLifePer)) / 100;
      const base = sk.def.id === 'ryoshu_s1' || sk.def.id === 'ryoshu_s2';
      if (u.flags['rodion'] && base && victim.statuses['shield']) m += 0.1;
      if (u.flags['honglu']) m += 0.1;
      return m;
    },
    damageTakenMod(c) {
      const u = c.self;
      let m = -T.severanceReduction * c.getRes(u, 'severance');
      if (u.flags['outis']) m -= 0.2;
      if (u.statuses['shin_dihui']) m -= T.shinReduction;
      return m;
    },
    onDamaged(c, amount) {
      const u = c.self;
      if (u.flags['outis'] && Number(u.flags['outisHits'] ?? 0) < 2) {
        u.flags['outisHits'] = Number(u.flags['outisHits'] ?? 0) + 1;
        c.addStatus(u, 'offense_level_up', 1);
      }
      if (T.transferShare <= 0) return;
      const ally = hosAllies(c).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      const moved = Math.floor(amount * T.transferShare);
      if (!ally || moved <= 0) return;
      // Le transfert ne doit JAMAIS la ressusciter : si le coup est létal même après transfert, elle tombe.
      const before = Number(u.flags['hpBeforeHit'] ?? u.hp + amount);
      const after = before - (amount - moved);
      if (after <= 0) return;
      c.heal(u, after - u.hp);
      c.damageFixed(ally, moved, null, 'Saikai (transfert)');
    },
    onLethal(c) {
      const u = c.self;
      if (!T.lastStand || u.flags['lastStand']) return false;
      u.flags['lastStand'] = true;
      u.hp = 1;
      u.invulnerable = true; // invincible jusqu'à la fin du tour (réinitialisé en fin de tour)
      c.log('Ryoshu refuse de tomber : elle survit avec 1 PV et est invincible jusqu’à la fin du tour (Saikai).', 'revive', { uid: u.uid });
      return true;
    },
    onAnyDeath(c, dead) {
      const u = c.self;
      if (dead.team !== u.team || dead.uid === u.uid || !isHos(dead)) return;
      addEnt(c, 1);
      c.addRes(u, 'severance', 1);
      u.flags[dead.charId] = true;
      if (dead.charId === 'yisang') u.flags['yisangDead'] = true;
      if (dead.charId === 'honglu') u.flags['honglu'] = true;
      c.log(`Saikai : la chute de ${c.def(dead).name} renforce Ryoshu (Entanglement +1, String Severance +1).`, 'info', { uid: u.uid });
    },
    onTurnEnd(c) {
      const u = c.self;
      // Tiansha adapté : déclenché par Phantom Step.
      if (u.flags['tianshaPending']) {
        u.flags['tianshaPending'] = false;
        const ally = hosAllies(c)
          .filter((a) => !u.flags[`tiansha_${a.uid}`])
          .sort((a, b) => b.slot - a.slot)[0];
        if (ally && T.tianshaEnabled) {
          u.flags[`tiansha_${ally.uid}`] = true;
          c.useFree(u, 'ryoshu_s12', ally);
        }
      }
      // Rend Space - Echoshear utilisé : relève le plafond d'Entanglement et consomme Dihui.
      if (u.flags['echoUsed']) {
        u.flags['echoUsed'] = false;
        c.setRes(u, 'dihui', c.getRes(u, 'dihui') - T.dihuiNeeded);
        if (Number(u.flags['echoRaises']) < T.maxEchoRaises) {
          u.flags['echoRaises'] = Number(u.flags['echoRaises']) + 1;
          u.flags['entCap'] = Math.min(6, Number(u.flags['entCap']) + 1);
        }
        c.setRes(u, 'entanglement', 0);
      }
      // Dihui Star : String Connection puis Echoshear.
      if (c.getRes(u, 'dihui') >= T.dihuiNeeded) {
        if (!u.flags['stringDone']) {
          u.flags['stringDone'] = true;
          const foes = c.enemiesOf(u);
          if (foes.length) {
            c.log("Dihui Star's Blade atteint 50 : String Connection se déclenche !", 'ultimate', { uid: u.uid });
            c.useFree(u, 'ryoshu_s33', foes[c.randInt(0, foes.length - 1)]);
          }
        }
        u.flags['echoReady'] = !!u.flags['stringDone'];
      } else u.flags['echoReady'] = false;
    },
  },
};
