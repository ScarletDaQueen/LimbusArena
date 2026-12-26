import type { CharacterDef, Ctx, SkillDef, SkillRuntime, Unit } from '../../engine/types';

// =====================================================================
//  HATSUNE MIKU — Vocaloid (création originale)
//  Chanteuse de soutien : elle monte le Hype en chantant, puis galvanise toute l'équipe,
//  avant un grand concert final.
// =====================================================================
export const MIKU_TUNING = {
  hypeMax: 10, hypePerTurn: 1, hypeOnClashWin: 1,
  hypeBonusAt: 5, hypeBonus: 0.1,
  anthemCost: 4, anthemPower: 2, anthemHeal: 0.08,
  finaleCost: 10, finaleDmg: 0.2, finaleShield: 20,
  diveHype: 2, diveSp: 3,
  /** Passif « Countdown » : S1 → S2 → S3 déclenche le Miku Miku Beam. */
  beamCoins: 5, beamBase: 1, beamCoin: 0, beamPierceFragility: 2,
};
const T = MIKU_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const cd = (c: Ctx): number => c.getRes(c.self, 'countdown');
/** Pièces Unbreakable : le décompte ne doit pas être interrompu. */
const lock = (sk: SkillRuntime): void => { for (const k of sk.coins) k.unbreakable = true; };

const s1: SkillDef = {
  id: 'miku_s1', name: 'Leek Slash', slot: 's1', sin: 'lust', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { onHit: (c) => { c.addRes(c.self, 'hype', 1); } }],
  description: 'Un coup de poireau. 2 pièces ; la 2e touche rend 1 Hype. Passif Countdown : en lançant le décompte (« And now, the moment you\'ve been waiting for… One »), ses pièces deviennent Unbreakable.',
  onUse(c, sk) {
    if (cd(c) !== 0) return;
    c.setRes(c.self, 'countdown', 1);
    lock(sk);
    c.log('« And now, the moment you\'ve been waiting for… One ! » — le décompte de Miku commence.', 'ultimate', { uid: c.self.uid, voice: ['miku_andnow', 'miku_one'] });
  },
};
const s2: SkillDef = {
  id: 'miku_s2', name: 'World Is Mine', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce', basePower: 4, coinPower: 4, target: 'single',
  coins: [{ onHit: (c) => { c.addStatus(tgt(c), 'sinking', 2, 1); } }, {}, { onHit: (c) => { c.addRes(c.self, 'hype', 1); } }],
  description: 'Ses notes aiguës blessent l\'esprit : 3 pièces, la 1re applique Sinking (2/1), la dernière rend 1 Hype. Passif Countdown : au décompte 1, « Two ! » et ses pièces deviennent Unbreakable.',
  onUse(c, sk) {
    if (cd(c) !== 1) return;
    c.setRes(c.self, 'countdown', 2);
    lock(sk);
    c.log('« Two ! » — le décompte de Miku avance.', 'ultimate', { uid: c.self.uid, voice: ['miku_two'] });
  },
};
const beam: SkillDef = {
  id: 'miku_beam', name: 'Miku Miku Beam', slot: 'hidden', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: T.beamBase, coinPower: T.beamCoin, target: 'all', unclashable: true, noStagger: true,
  coins: Array.from({ length: T.beamCoins }, () => ({ unbreakable: true })),
  description: `Le rayon final de Miku (déclenché par le Countdown). ${T.beamCoins} pièces Unbreakable sur TOUS les ennemis, dégâts Pierce. Pierce Fragility ${T.beamPierceFragility} appliquée avant le tir. Ne peut pas Stagger : si le seuil est atteint, la cible reçoit « Stagger Count Down » et sera Stagger au tour suivant. Miku est ensuite Étourdie 1 tour.`,
  conditionText: 'Déclenchée automatiquement par le passif Countdown (S1 → S2 → S3).',
};
const anthem: SkillDef = {
  id: 'miku_s3', name: 'Tell Your World', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'pierce', basePower: 0, coinPower: 0, target: 'self',
  cost: { res: 'hype', amount: T.anthemCost }, costText: `${T.anthemCost} Hype`, conditionText: `${T.anthemCost} Hype.`,
  coins: [],
  description: `Hymne : toute l'équipe gagne Power Up ${T.anthemPower} ce tour et récupère ${T.anthemHeal * 100} % de ses PV max. Coûte ${T.anthemCost} Hype. Passif Countdown : au décompte 2, « Three… Ready ? » enchaîne sur le Miku Miku Beam.`,
  onUse(c) {
    for (const a of c.alliesOf(c.self)) {
      c.addStatus(a, 'power_up', T.anthemPower, 0);
      c.heal(a, Math.round(a.maxHp * T.anthemHeal));
    }
    c.log('Miku chante « Tell Your World » : toute l\'équipe est galvanisée !', 'info', { uid: c.self.uid });
    // Countdown : « Three… Ready ? » puis enchaînement direct sur le Miku Miku Beam.
    if (cd(c) === 2) {
      c.setRes(c.self, 'countdown', 0);
      c.log('« Three… Ready ? » — MIKU MIKU BEAAAM !', 'ultimate', { uid: c.self.uid, voice: ['miku_three', 'miku_ready'], beam: true });
      for (const e of c.enemiesOf(c.self)) c.addStatus(e, 'pierce_fragility', T.beamPierceFragility, 0);
      c.useFree(c.self, 'miku_beam', null);
      c.addStatus(c.self, 'stunned', 1, 0, { next: true });
      c.log('Miku, épuisée par son rayon, sera Étourdie au prochain tour.', 'info', { uid: c.self.uid });
    }
  },
};
const finale: SkillDef = {
  id: 'miku_ex', name: 'Concert Finale — Senbonzakura', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash', basePower: 5, coinPower: 5, target: 'all',
  cost: { res: 'hype', amount: T.finaleCost }, costText: `${T.finaleCost} Hype`, conditionText: `${T.finaleCost} Hype.`,
  coins: [{ onHit: (c) => { c.addStatus(tgt(c), 'sinking', 3, 2); } }, {}, {}, {}],
  description: `ULTIME. Une pluie de lames sur TOUS les ennemis (4 pièces), +${T.finaleDmg * 100} % dégâts, Sinking sur la 1re. Son équipe gagne un Shield de ${T.finaleShield}. Coûte ${T.finaleCost} Hype.`,
  onUse(c, sk) {
    sk.dmgBonus += T.finaleDmg;
    for (const a of c.alliesOf(c.self)) c.addStatus(a, 'shield', T.finaleShield, 0);
  },
};
const dive: SkillDef = {
  id: 'miku_def', name: 'Stage Dive', slot: 'def', sin: 'lust', kind: 'evade', damageType: 'slash', basePower: 3, coinPower: 5, target: 'self', coins: [{}],
  description: `Défense (1 pièce). Si elle gagne le clash : +${T.diveHype} Hype et +${T.diveSp} SP.`,
  onClashWin(c) { c.addRes(c.self, 'hype', T.diveHype); c.changeSp(c.self, T.diveSp, 'public'); },
};

export const miku: CharacterDef = {
  id: 'miku', name: 'Hatsune Miku', title: 'Virtual Diva', franchise: 'Vocaloid', color: '#39c5bb',
  source: 'Création originale', official: false,
  description: "La diva virtuelle : elle monte le Hype en chantant, galvanise et soigne toute son équipe avec Tell Your World, puis déclenche son concert final sur tous les ennemis.",
  hp: 190, speed: [3, 7], defense: 54, offense: 60, staggerThresholds: [50],
  res: { slash: 1.25, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 0.75, pride: 1, envy: 1 },
  skills: [s1, s2, anthem, finale, dive, beam],
  resources: [{ key: 'countdown', label: 'Countdown', max: 3, initial: 0, color: '#c58bff', desc: 'S1 → S2 → S3 : au 3e temps, Miku Miku Beam.' }, { key: 'hype', label: 'Hype', max: T.hypeMax, initial: 0, color: '#39c5bb', desc: `+${T.hypePerTurn} par tour, +${T.hypeOnClashWin} en gagnant un clash. Hymne à ${T.anthemCost}, Finale à ${T.finaleCost}.` }],
  passives: [
    { id: 'hype', icon: 'miku_hype.webp', name: 'Public en délire', description: `+${T.hypePerTurn} Hype par tour, +${T.hypeOnClashWin} en gagnant un clash.` },
    { id: 'countdown', name: 'Countdown', icon: 'countdown.webp', description: `Orgueil. Miku lance un décompte : sa S1 (« And now, the moment you've been waiting for… One »), puis sa S2 (« Two »), puis sa S3 (« Three… Ready ? »). À chaque étape, les pièces de la compétence deviennent Unbreakable. À la S3, elle enchaîne aussitôt sur MIKU MIKU BEAM : ${T.beamCoins} pièces Unbreakable Pierce sur TOUS les ennemis, après leur avoir appliqué Pierce Fragility ${T.beamPierceFragility}. Elle est ensuite Étourdie 1 tour.` },
    { id: 'idol', icon: 'miku_idol.webp', name: 'Pleine voix', description: `À ${T.hypeBonusAt}+ Hype, ses dégâts sont augmentés de ${T.hypeBonus * 100} %.` },
  ],
  notes: ['Son équipe profite de son Hymne : mieux vaut la protéger le temps que le Hype monte.'],
  hooks: {
    onTurnStart(c) { c.addRes(c.self, 'hype', T.hypePerTurn); },
    onClashResult(c, _sk, won) { if (won) c.addRes(c.self, 'hype', T.hypeOnClashWin); },
    damageDealtMod(c) { return c.getRes(c.self, 'hype') >= T.hypeBonusAt ? T.hypeBonus : 0; },
  },
};
