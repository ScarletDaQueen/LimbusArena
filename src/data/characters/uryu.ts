import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  URYU ISHIDA — Bleach : Thousand-Year Blood War (Quincy, Sternritter « A » / Schrift « The Antithesis »).
//  Gimmicks :
//   • REISHI (0-10)      : +1 par tour et par Clash gagné. 5+ : +1 Coin Power. Paie Seele Schneider, Federzwinger, Letzt Stil, Vollständig.
//   • GINTŌ (0-3)        : tubes d'argent chargés (Seele Schneider, Hirenkyaku). 2 Gintō : Sprenger remplace Licht Regen.
//   • BLUT (0-6)         : +1 par coup subi. 4 Blut : Blut Vene remplace la défense (état défensif 3 tours, sprites cyan).
//   • ASSIST ATTACK      : quand un allié attaque, Uryu enchaîne Heilig Pfeil derrière lui ; et il s'assiste lui-même s'il gagne le Clash de son S1.
//   • VOLLSTÄNDIG        : forme complète 3 tours (ailes de Reishi, flèches illimitées), S1 → Schwarm, EX → Sternenstaub.
//   • THE ANTITHESIS     : une fois par combat, un coup fatal est annulé et renvoyé à l'attaquant.
// =====================================================================
export const URYU_TUNING = {
  reishiMax: 10, ginMax: 3, blutMax: 6,
  turnGain: 1, clashGain: 1, boostAt: 5, boostPower: 1,
  s1Fragile: 1,
  assistFragile: 1,
  schwarmFragile: 2,
  s2Rupture: 2, s2RuptureCount: 2,
  sprengerCost: 2, sprengerTremor: 3, sprengerTremorCount: 2,
  seeleCost: 3, seeleBleed: 2, seeleBleedCount: 2, seeleGin: 1,
  federCost: 3, federPowerDown: 2, federClashDown: 2, federGain: 2,
  letztCost: 5, letztBelow: 0.4, letztExhaust: 2,
  vollCost: 8, vollTurns: 3, vollDmg: 0.2, vollTaken: -0.15, vollPower: 1,
  sternFragile: 2,
  hirenGain: 2, hirenGin: 1, hirenBlut: 1, hirenHaste: 1,
  blutCost: 4, bvTurns: 3, bvTaken: -0.3, bvReishi: 1,
  fragileDmg: 0.1,
  antithBelow: 0.4, antithHeal: 0.4, antithBack: 0.3,
  forceBelow: 0.4, forceGain: 1,
};
const T = URYU_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const bv = (u: Unit): boolean => n(u, 'bv') > 0;
const vol = (u: Unit): boolean => n(u, 'vol') > 0;
const fragile = (c: Ctx, p: number) => (cc: Ctx): void => cc.addStatus(tgt(cc), 'fragile', p, 0, { next: true });
void fragile;
const frag = (p: number) => ({ onHead: (c: Ctx) => c.addStatus(tgt(c), 'fragile', p, 0, { next: true }), headText: `${p} Fragile (prochain tour).` });

// ------------------------------------------------------------------ S1
const s1Hooks = {
  onClashWin(c: Ctx): void { c.self.flags['selfAssist'] = true; },
  afterAttack(c: Ctx): void {
    const u = c.self;
    if (!u.flags['selfAssist']) return;
    u.flags['selfAssist'] = false;
    const t = c.target;
    if (t && t.alive) { c.log('Uryu s\'assiste lui-même : Assist Attack !', 'info', { uid: u.uid }); c.useFree(u, 'uryu_assist', t); }
  },
};
const s1: SkillDef = {
  id: 'uryu_s1', name: 'Heilig Pfeil', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single', coins: [{}, frag(T.s1Fragile)],
  description: `Flèche sacrée du Heilig Bogen : 2 pièces perforantes, la dernière Head inflige ${T.s1Fragile} Fragile (prochain tour). Gagner le Clash déclenche une Assist Attack sur lui-même.`,
  ...s1Hooks,
};
const assist: SkillDef = {
  id: 'uryu_assist', name: 'Assist Attack : Heilig Pfeil', slot: 'hidden', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 2, coinPower: 3, target: 'single', coins: [{}, frag(T.assistFragile)], available: () => false, unclashable: true,
  conditionText: 'Se déclenche derrière une attaque alliée, ou après un Clash gagné avec Heilig Pfeil.',
  description: `Flèche d'appui : 2 pièces perforantes, la dernière Head inflige ${T.assistFragile} Fragile.`,
};
const schwarm: SkillDef = {
  id: 'uryu_s1v', name: 'Heilig Pfeil : Schwarm', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 3, coinPower: 3, target: 'single', replaces: 'uryu_s1', available: vol,
  coins: [{}, {}, {}, frag(T.schwarmFragile)],
  conditionText: 'Remplace Heilig Pfeil pendant Vollständig.',
  description: `Les flèches illimitées de Vollständig : 4 pièces perforantes, la dernière Head inflige ${T.schwarmFragile} Fragile. Assist Attack sur Clash gagné.`,
  ...s1Hooks,
};
// ------------------------------------------------------------------ S2
const regen: SkillDef = {
  id: 'uryu_s2', name: 'Licht Regen', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'rupture', T.s2Rupture, T.s2RuptureCount), headText: `${T.s2Rupture} Rupture / ${T.s2RuptureCount} Count.` }],
  description: `Pluie de flèches sur une cible : 4 pièces perforantes, la dernière Head inflige ${T.s2Rupture} Rupture (${T.s2RuptureCount} Count).`,
};
const sprenger: SkillDef = {
  id: 'uryu_s22', name: 'Sprenger', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'single', replaces: 'uryu_s2',
  available: (u) => (u.res['ginto'] ?? 0) >= T.sprengerCost,
  cost: { res: 'ginto', amount: T.sprengerCost }, costText: `${T.sprengerCost} Gintō`,
  coins: [{}, {}, { onHit: (c) => { c.addStatus(tgt(c), 'tremor', T.sprengerTremor, T.sprengerTremorCount); c.triggerTremorBurst(tgt(c)); }, headText: `${T.sprengerTremor} Tremor + Tremor Burst.` }],
  conditionText: `Remplace Licht Regen à ${T.sprengerCost} Gintō.`,
  description: `Le Reishi stocké dans les Gintō explose : 3 pièces contondantes, la dernière inflige ${T.sprengerTremor} Tremor (${T.sprengerTremorCount} Count) et déclenche un Tremor Burst. Coûte ${T.sprengerCost} Gintō.`,
};
// ------------------------------------------------------------------ S3
const seele: SkillDef = {
  id: 'uryu_s3', name: 'Seele Schneider', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.seeleBleed, T.seeleBleedCount), headText: `${T.seeleBleed} Bleed / ${T.seeleBleedCount} Count.` }],
  cost: { res: 'reishi', amount: T.seeleCost }, costText: `${T.seeleCost} Reishi`, conditionText: `Coûte ${T.seeleCost} Reishi.`,
  afterAttack(c) { c.addRes(c.self, 'ginto', T.seeleGin); },
  description: `Les lames de Reishi : 4 pièces tranchantes, la dernière Head inflige ${T.seeleBleed} Bleed (${T.seeleBleedCount} Count). +${T.seeleGin} Gintō. Coûte ${T.seeleCost} Reishi.`,
};
const feder: SkillDef = {
  id: 'uryu_s33', name: 'Federzwinger', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single', replaces: 'uryu_s3',
  available: (u) => bv(u) && u.hp >= u.maxHp * T.letztBelow,
  cost: { res: 'reishi', amount: T.federCost }, costText: `${T.federCost} Reishi`,
  coins: [{}, {}, { onHead: (c) => {
    c.addStatus(tgt(c), 'power_down', T.federPowerDown, 0, { next: true });
    c.addStatus(tgt(c), 'clash_power_down', T.federClashDown, 0, { next: true });
    c.addRes(c.self, 'reishi', T.federGain);
  }, headText: `${T.federPowerDown} Power Down et ${T.federClashDown} Clash Power Down (prochain tour), +${T.federGain} Reishi.` }],
  conditionText: 'Remplace Seele Schneider pendant Blut Vene.',
  description: `Absorbe le Reiatsu : 3 pièces perforantes, la dernière Head inflige ${T.federPowerDown} Power Down et ${T.federClashDown} Clash Power Down et lui rend ${T.federGain} Reishi. Coûte ${T.federCost} Reishi.`,
};
const letzt: SkillDef = {
  id: 'uryu_letzt', name: 'Quincy: Letzt Stil', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 8, coinPower: 6, target: 'single', replaces: 'uryu_s3',
  available: (u) => u.hp < u.maxHp * T.letztBelow,
  cost: { res: 'reishi', amount: T.letztCost }, costText: `${T.letztCost} Reishi`,
  coins: [{}, {}, {}, {}],
  afterAttack(c) { c.self.flags['exhaust'] = T.letztExhaust; c.log('Letzt Stil : Uryu s\'épuise, son Reishi ne revient plus.', 'info', { uid: c.self.uid }); },
  conditionText: `Remplace Seele Schneider sous ${T.letztBelow * 100} % de PV.`,
  description: `Le Style Ultime : 4 pièces tranchantes très lourdes. Ensuite, Uryu n'absorbe plus de Reishi pendant ${T.letztExhaust} tours. Coûte ${T.letztCost} Reishi.`,
};
// ------------------------------------------------------------------ EX
const vollst: SkillDef = {
  id: 'uryu_ex', name: 'Vollständig', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  available: (u) => !vol(u),
  cost: { res: 'reishi', amount: T.vollCost }, costText: `${T.vollCost} Reishi`, conditionText: `${T.vollCost} Reishi.`,
  onUse(c) {
    c.self.flags['vol'] = T.vollTurns;
    c.addStatus(c.self, 'haste', 1, 0, { next: true });
    c.log('« Vollständig. » Uryu déploie ses ailes de Reishi, des flèches sans fin l\'entourent.', 'ultimate', { uid: c.self.uid });
  },
  description: `Forme complète pendant ${T.vollTurns} tours : +${T.vollDmg * 100} % de dégâts, -${-T.vollTaken * 100} % de dégâts subis, +${T.vollPower} Coin Power, Heilig Pfeil devient Schwarm et l'EX devient Sternenstaub. Coûte ${T.vollCost} Reishi.`,
};
const sternen: SkillDef = {
  id: 'uryu_ex2', name: 'Sternenstaub', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'all', replaces: 'uryu_ex', available: vol,
  coins: [{}, {}, {}, {}, frag(T.sternFragile)],
  afterAttack(c) { c.self.flags['vol'] = 0; c.log('La forme Vollständig se dissipe.', 'info', { uid: c.self.uid }); },
  conditionText: 'Remplace Vollständig pendant la forme. Met fin à la forme.',
  description: `Les flèches se condensent en un pentagramme géant : 5 pièces perforantes sur TOUS les adversaires, la dernière Head inflige ${T.sternFragile} Fragile (prochain tour). Met fin à Vollständig.`,
};
// ------------------------------------------------------------------ DEF
const hiren: SkillDef = {
  id: 'uryu_def', name: 'Hirenkyaku', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 5, target: 'self', coins: [{}], conditionText: 'Défense.',
  description: `Pas de Quincy (1 pièce, Coin Power 5). Esquive réussie : +${T.hirenGain} Reishi, +${T.hirenGin} Gintō, +${T.hirenBlut} Blut et ${T.hirenHaste} Haste (prochain tour).`,
  onClashWin(c) {
    c.addRes(c.self, 'reishi', T.hirenGain); c.addRes(c.self, 'ginto', T.hirenGin); c.addRes(c.self, 'blut', T.hirenBlut);
    c.addStatus(c.self, 'haste', T.hirenHaste, 0, { next: true });
  },
};
const bvSkill: SkillDef = {
  id: 'uryu_bv', name: 'Blut Vene', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 6, target: 'self', coins: [{}], replaces: 'uryu_def',
  available: (u) => (u.res['blut'] ?? 0) >= T.blutCost && !bv(u),
  cost: { res: 'blut', amount: T.blutCost }, costText: `${T.blutCost} Blut`,
  conditionText: `Remplace Hirenkyaku à ${T.blutCost} Blut.`,
  onUse(c) {
    c.self.flags['bv'] = T.bvTurns;
    c.log('Blut Vene : le Reishi circule dans ses veines, sa peau s\'illumine de bleu.', 'info', { uid: c.self.uid });
  },
  description: `Le Reishi parcourt les vaisseaux : pendant ${T.bvTurns} tours, -${-T.bvTaken * 100} % de dégâts subis et +${T.bvReishi} Reishi par tour. Federzwinger remplace Seele Schneider. Esquive (1 pièce, Coin Power 6). Coûte ${T.blutCost} Blut.`,
};

export const uryu: CharacterDef = {
  id: 'uryu', name: 'Uryu Ishida', title: 'Sternritter "A" — The Antithesis', franchise: 'Bleach (TYBW)', color: '#6fb6ff',
  source: 'Bleach : Thousand-Year Blood War (adaptation)', official: false,
  description: "Le Quincy de la guerre de sang. Il enchaîne derrière ses alliés, endurcit son sang avec Blut Vene, libère Vollständig et peut renvoyer la mort à l'envoyeur grâce à l'Antithesis.",
  hp: 195, speed: [3, 6], defense: 50, offense: 58, staggerThresholds: [50],
  res: { slash: 2, pierce: 0.25, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [s1, assist, schwarm, regen, sprenger, seele, feder, letzt, hiren, bvSkill, vollst, sternen],
  resources: [
    { key: 'reishi', label: 'Reishi', max: T.reishiMax, initial: 0, color: '#6fb6ff', counter: true, desc: `+${T.turnGain} par tour, +${T.clashGain} par Clash gagné. À ${T.boostAt}+ : +${T.boostPower} Coin Power.` },
    { key: 'ginto', label: 'Gintō', max: T.ginMax, initial: 1, color: '#c9d6e8', counter: true, desc: `Tubes d'argent. ${T.sprengerCost} Gintō : Sprenger.` },
    { key: 'blut', label: 'Blut', max: T.blutMax, initial: 0, color: '#e4575f', counter: true, desc: `+1 par coup subi. ${T.blutCost} Blut : Blut Vene.` },
  ],
  passives: [
    { id: 'gather', icon: 'gather.webp', name: 'Reishi Gathering', description: `+${T.turnGain} Reishi par tour, +${T.clashGain} par Clash gagné.` },
    { id: 'focus', icon: 'focus.webp', name: 'Quincy Precision', description: `À ${T.boostAt} Reishi ou plus : +${T.boostPower} Coin Power. +${T.fragileDmg * 100} % de dégâts contre une cible Fragile.` },
    { id: 'assist', icon: 'assist.webp', name: 'Assist Attack', description: "Quand un allié attaque (une fois par tour), Uryu enchaîne une Assist Attack sur la même cible. S'il gagne le Clash de son S1, il s'assiste lui-même." },
    { id: 'bv', icon: 'bv.webp', name: 'Blut Vene', description: `+1 Blut par coup subi. À ${T.blutCost} Blut, la défense devient Blut Vene : -${-T.bvTaken * 100} % de dégâts subis pendant ${T.bvTurns} tours.` },
    { id: 'ginto', icon: 'ginto.webp', name: 'Gintō', description: `Seele Schneider et Hirenkyaku chargent des tubes d'argent. À ${T.sprengerCost}, Sprenger remplace Licht Regen.` },
    { id: 'anti', icon: 'anti.webp', name: 'The Antithesis', description: `Une fois par combat : un coup fatal est annulé, Uryu revient à ${T.antithHeal * 100} % de PV et l'attaquant subit ${T.antithBack * 100} % des PV max d'Uryu en dégâts fixes.` },
    { id: 'last', icon: 'last.webp', name: 'Pride of the Last Quincy', description: `Sous ${T.forceBelow * 100} % de PV : +${T.forceGain} Reishi supplémentaire par tour. Letzt Stil devient disponible.` },
  ],
  notes: ["Les sprites passent en bleu cyan pendant Blut Vene et Vollständig.", "Heilig Pfeil, Licht Regen, Sprenger, Seele Schneider, Federzwinger, Letzt Stil, Hirenkyaku, Blut Vene, Vollständig, Sternenstaub, Antithesis."],
  hooks: {
    onBattleStart(c) { c.self.flags['assistTurn'] = -1; },
    onTurnStart(c) {
      const u = c.self;
      if (n(u, 'bv') > 0) u.flags['bv'] = n(u, 'bv') - 1;
      if (n(u, 'vol') > 0) u.flags['vol'] = n(u, 'vol') - 1;
      const ex = n(u, 'exhaust');
      if (ex > 0) { u.flags['exhaust'] = ex - 1; return; }
      c.addRes(u, 'reishi', T.turnGain);
      if (bv(u)) c.addRes(u, 'reishi', T.bvReishi);
      if (u.hp < u.maxHp * T.forceBelow) c.addRes(u, 'reishi', T.forceGain);
    },
    onClashResult(c, _sk, won) { if (won && n(c.self, 'exhaust') <= 0) c.addRes(c.self, 'reishi', T.clashGain); },
    onDamaged(c, amount) { if (amount > 0) c.addRes(c.self, 'blut', 1); },
    onAllyAttack(c, ally, sk) {
      void sk;
      const u = c.self; const t = c.target;
      if (!t || !t.alive || n(u, 'assistTurn') === c.state.turn) return;
      if (ally.team !== u.team || t.team === u.team) return;
      u.flags['assistTurn'] = c.state.turn;
      c.log(`Uryu enchaîne derrière ${c.def(ally).name} : Assist Attack !`, 'info', { uid: u.uid });
      c.useFree(u, 'uryu_assist', t);
    },
    damageTakenMod(c) { return (bv(c.self) ? T.bvTaken : 0) + (vol(c.self) ? T.vollTaken : 0); },
    damageDealtMod(c, victim) {
      return (vol(c.self) ? T.vollDmg : 0) + ((victim.statuses['fragile']?.potency ?? 0) > 0 ? T.fragileDmg : 0);
    },
    coinPowerMod(c) { return ((c.self.res['reishi'] ?? 0) >= T.boostAt ? T.boostPower : 0) + (vol(c.self) ? T.vollPower : 0); },
    onLethal(c, attacker) {
      const u = c.self;
      if (u.flags['antithesis']) return false;
      u.flags['antithesis'] = true;
      u.hp = Math.max(1, Math.round(u.maxHp * T.antithHeal));
      u.invulnerable = true;
      for (const id of ['bleed', 'burn', 'rupture', 'sinking']) c.clearStatus(u, id);
      c.log('« The Antithesis. » Uryu renvoie la mort à l\'attaquant !', 'revive', { uid: u.uid });
      if (attacker && attacker.alive) c.damageFixed(attacker, Math.round(u.maxHp * T.antithBack), u, 'The Antithesis');
      return true;
    },
  },
};
