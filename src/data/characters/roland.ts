import type { CharacterDef, CoinDef, Ctx, DamageType, Sin, SkillDef, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  ROLAND — Black Silence. Quatre styles d'armes, combos, jauge Furioso.
//  Création originale inspirée de Library of Ruina. Équilibrage : ROLAND_TUNING.
//
//  Les compétences affichées dépendent de l'arme équipée (flag 'weapon').
//  Changement d'arme à chaque utilisation : S1 = même arme, S2 = arme suivante,
//  S3 = arme opposée (+2). Changer d'arme donne « Fluidité » à la compétence suivante.
//  Les compétences de slot 'hidden' (suites de combo / étapes de Furioso)
//  ne sont jamais proposées au joueur : elles sont lancées par useFree.
// =====================================================================
export const ROLAND_TUNING = {
  furiosoMax: 12,
  furiosoCost: 10,
  furiosoPerHit: 1,
  furiosoClashWin: 2,
  furiosoClashLose: 1,
  furiosoParry: 3,
  fluidityPower: 1,
  fluidityDmg: 0.1,
  furiosoDmg: 0.3,
};
const T = ROLAND_TUNING;

type W = 'mook' | 'allas' | 'wheel' | 'atelier';
const ORDER: W[] = ['mook', 'allas', 'wheel', 'atelier'];
const SPEC: Record<W, { label: string; full: string; dmg: DamageType; sin: Sin }> = {
  mook: { label: 'Mook', full: 'Mook Workshop', dmg: 'slash', sin: 'wrath' },
  allas: { label: 'Allas', full: 'Allas Workshop', dmg: 'pierce', sin: 'lust' },
  wheel: { label: 'Wheel', full: 'Wheelworks', dmg: 'blunt', sin: 'gluttony' },
  atelier: { label: 'Atelier', full: 'Crystal Atelier', dmg: 'slash', sin: 'pride' },
};

const weaponOf = (u: Unit): W => (u.flags['weapon'] as W) ?? 'mook';

function setWeapon(c: Ctx, u: Unit, w: W): void {
  const prev = u.flags['weapon'];
  u.flags['weapon'] = w;
  for (const k of ORDER) delete u.statuses[`rl_w_${k}`];
  c.addStatus(u, `rl_w_${w}`, 1, 0, { set: true });
  if (prev && prev !== w) c.log(`Roland change de style : ${SPEC[prev as W].full} → ${SPEC[w].full}.`, 'info', { uid: u.uid, weapon: w });
}

const styleStatuses: StatusDef[] = ORDER.map((w) => ({
  id: `rl_w_${w}`, name: `Style : ${SPEC[w].full}`, kind: 'neutral' as const, usesPotency: true, usesCount: false, maxPotency: 1,
  desc: `Arme équipée : ${SPEC[w].full} (${SPEC[w].dmg}). Détermine les compétences disponibles.`,
}));

// ---------- effets utilitaires ----------
const onTarget = (fn: (c: Ctx, t: Unit) => void) => (c: Ctx) => {
  if (c.target) fn(c, c.target);
};
const bleed = (p: number, n: number): Pick<CoinDef, 'onHit' | 'headText'> => ({ headText: `Bleed ${p}/${n}`, onHit: onTarget((c, t) => c.addStatus(t, 'bleed', p, n)) });
const rupture = (p: number, n: number): Pick<CoinDef, 'onHit' | 'headText'> => ({ headText: `Rupture ${p}/${n}`, onHit: onTarget((c, t) => c.addStatus(t, 'rupture', p, n)) });

function comboFollow(w: W) {
  return (c: Ctx, sk: { temp: Record<string, number> }) => {
    if ((sk.temp['hits'] ?? 0) > 0 && c.target && c.self.alive) {
      c.log(`COMBO ! ${SPEC[w].full} enchaîne.`, 'info', { uid: c.self.uid, combo: true });
      c.useFree(c.self, `rl_follow_${w}`, c.target);
    }
  };
}

function mk(w: W, n: 1 | 2 | 3, name: string, base: number, cp: number, coins: CoinDef[], description: string, extra: Partial<SkillDef> = {}): SkillDef {
  const sp = SPEC[w];
  return {
    id: `rl_${w}_s${n}`, name: `${sp.label} : ${name}`, slot: `s${n}`, sin: sp.sin, kind: 'attack', damageType: sp.dmg,
    basePower: base, coinPower: cp, coins, target: 'single', description,
    conditionText: `Style requis : ${sp.full}. ${n === 1 ? 'Garde le style.' : n === 2 ? 'Passe au style suivant + combo (suite gratuite si touche).' : 'Passe au style opposé.'}`,
    available: (u) => u.flags['weapon'] === w,
    afterAttack: n === 2 ? comboFollow(w) : undefined,
    ...extra,
  };
}

function follow(w: W): SkillDef {
  const sp = SPEC[w];
  return {
    id: `rl_follow_${w}`, name: `Combo ${sp.label}`, slot: 'hidden', sin: 'envy', kind: 'attack', damageType: sp.dmg,
    basePower: 3, coinPower: 5, target: 'single', coins: [{}],
    description: `Suite gratuite (1 Coin) déclenchée par un combo ou une parade réussie avec ${sp.full}.`,
  };
}

const weaponSkills: SkillDef[] = [
  // ---- Mook Workshop : Bleed ----
  mk('mook', 1, 'Quick Slice', 3, 4, [{}, bleed(2, 2)], '2 Coins. Le 2e coup inflige Bleed 2/2.'),
  mk('mook', 2, 'Triple Carve', 3, 4, [{}, {}, bleed(2, 2)], '3 Coins, Bleed 2/2 sur le dernier. Combo : suite gratuite si une pièce touche.'),
  mk('mook', 3, "Butcher's Dance", 4, 3, [bleed(1, 1), bleed(1, 1), bleed(1, 1), bleed(1, 1)], '4 Coins, chaque touche : Bleed 1/1.'),
  // ---- Allas Workshop : Rupture ----
  mk('allas', 1, 'Thrust', 3, 4, [{}, rupture(2, 2)], '2 Coins. Le 2e coup inflige Rupture 2/2.'),
  mk('allas', 2, 'Lunge', 4, 4, [{}, {}, rupture(2, 2)], '3 Coins, Rupture 2/2 sur le dernier. Combo : suite gratuite si une pièce touche.'),
  mk('allas', 3, 'Piercing Gale', 4, 3, [rupture(1, 1), rupture(1, 1), rupture(1, 1), { dmgBonus: 0.2, ...rupture(1, 1) }], '4 Coins, Rupture 1/1 par touche ; dernier coin +20 % dégâts.'),
  // ---- Wheelworks : Fragilité contondante ----
  mk('wheel', 1, 'Heavy Spin', 4, 3, [{ headText: 'Blunt Fragility 1 (prochain tour)', onHit: onTarget((c, t) => c.addStatus(t, 'blunt_fragility', 1, 0, { next: true })) }, {}], '2 Coins lourds. Le 1er coup inflige Blunt Fragility 1 au prochain tour.'),
  mk('wheel', 2, 'Crushing Orbit', 4, 4, [{}, {}, { headText: 'Bind 1 (prochain tour)', onHit: onTarget((c, t) => c.addStatus(t, 'bind', 1, 0, { next: true })) }], '3 Coins, Bind 1 au prochain tour. Combo : suite gratuite si une pièce touche.'),
  mk('wheel', 3, 'Meteor Roll', 6, 5, [{}, {}, { headText: 'Fragile 2 (prochain tour)', onHit: onTarget((c, t) => c.addStatus(t, 'fragile', 2, 0, { next: true })) }], '3 gros Coins. Le dernier inflige Fragile 2 au prochain tour.'),
  // ---- Crystal Atelier : Shield / contre ----
  mk('atelier', 1, 'Crystal Edge', 3, 4, [{}, {}], '2 Coins. Gagne un Shield de 8 ce tour.', { onUse: (c) => c.addStatus(c.self, 'shield', 8) }),
  mk('atelier', 2, 'Mirror Cut', 3, 5, [{}, {}, { headText: '+5 SP', onHit: (c) => c.changeSp(c.self, 5, 'Mirror Cut') }], '3 Coins, Protection 1 ce tour, +5 SP au dernier coup. Combo : suite gratuite si une pièce touche.', { onUse: (c) => c.addStatus(c.self, 'protection', 1) }),
  mk('atelier', 3, 'Counter Edge', 4, 3, [{}, {}, {}, { dmgBonus: 0.2 }], '4 Coins, Shield 15 et Protection 2 ce tour ; dernier coin +20 % dégâts.', {
    onUse(c) {
      c.addStatus(c.self, 'shield', 15);
      c.addStatus(c.self, 'protection', 2);
    },
  }),
];

const parry: SkillDef = {
  id: 'rl_parry', name: 'Parry : Black Silence', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 5, coinPower: 5, target: 'self', coins: [{}, {}],
  description: `Parade (2 Coins). Si Roland remporte le Clash : +${T.furiosoParry} Furioso et contre-attaque gratuite avec l'arme équipée.`,
  conditionText: "Ne fait rien s'il n'est pas attaqué.",
  onClashWin(c) {
    c.addRes(c.self, 'furioso', T.furiosoParry);
    if (c.target && c.target.alive) c.useFree(c.self, `rl_follow_${weaponOf(c.self)}`, c.target);
  },
};

// ---------- Furioso : enchaînement de 5 attaques, une arme par étape ----------
const furStep = (id: string, label: string, w: W | 'durandal', sin: Sin, dmg: DamageType, base: number, cp: number, n: number): SkillDef => ({
  id, name: `Furioso — ${label}`, slot: 'hidden', sin, kind: 'attack', damageType: dmg, basePower: base, coinPower: cp,
  target: 'single', coins: Array.from({ length: n }, () => ({})), description: `Étape de Furioso : ${label}.`,
  onUse(c, sk) {
    sk.dmgBonus += T.furiosoDmg;
    c.log(`Furioso : ${label} !`, 'info', { uid: c.self.uid, furioso: w });
  },
});

const FUR_CHAIN = [
  'rl_fur_2', 'rl_fur_3', 'rl_fur_4', 'rl_fur_5',
];
const furSteps: SkillDef[] = [
  furStep('rl_fur_2', 'Allas Workshop', 'allas', 'lust', 'pierce', 4, 4, 2),
  furStep('rl_fur_3', 'Wheelworks', 'wheel', 'gluttony', 'blunt', 4, 4, 2),
  furStep('rl_fur_4', 'Mook Workshop', 'mook', 'wrath', 'slash', 3, 3, 3),
  furStep('rl_fur_5', 'Durandal', 'durandal', 'pride', 'slash', 8, 8, 2),
];

const furioso: SkillDef = {
  id: 'rl_furioso', name: 'Furioso', slot: 'ex', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 5, target: 'single', unclashable: true, coins: [{}, {}],
  cost: { res: 'furioso', amount: T.furiosoCost },
  description: 'ULTIME. Unclashable. Durandal puis enchaînement Allas → Wheelworks → Mook → Durandal final : 11 Coins, dégâts +30 %, une arme par étape.',
  conditionText: `${T.furiosoCost} Furioso.`,
  costText: `${T.furiosoCost} Furioso`,
  onUse(c, sk) {
    sk.dmgBonus += T.furiosoDmg;
    c.log('Furioso : Roland dégaine Durandal !', 'info', { uid: c.self.uid, furioso: 'durandal' });
  },
  afterAttack(c) {
    for (const id of FUR_CHAIN) {
      if (!c.self.alive || !c.target) break;
      c.useFree(c.self, id, c.target);
    }
    // Les touches du Furioso rechargeaient la jauge (12/12) : après l'ultime, elle repart à 1.
    c.setRes(c.self, 'furioso', 1);
  },
};

export const roland: CharacterDef = {
  id: 'roland', name: 'Roland', title: 'The Black Silence', franchise: 'Library of Ruina', color: '#34343c',
  source: 'Création originale (inspirée de Library of Ruina)', official: false,
  description: "Combattant technique à quatre styles d'armes. Chaque compétence change l'arme suivante : il faut planifier l'enchaînement pour charger la jauge Furioso et déclencher l'ultime.",
  hp: 235, speed: [3, 6], defense: 60, offense: 61, staggerThresholds: [50],
  res: { slash: 1, pierce: 0.25, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 0.75, envy: 1.25 },
  skills: [...weaponSkills, ...ORDER.map(follow), parry, furioso, ...furSteps],
  resources: [{ key: 'furioso', label: 'Furioso', max: T.furiosoMax, initial: 0, color: '#d9dde5', desc: `${T.furiosoCost} = ultime Furioso.` }],
  statuses: styleStatuses,
  passives: [
    { id: 'styles', icon: 'roland_styles.webp', name: "Maîtrise des armes", description: 'Mook (Slash/Bleed), Allas (Pierce/Rupture), Wheelworks (Blunt/Fragilité), Crystal Atelier (Slash/Shield). S1 garde l\'arme, S2 passe à la suivante, S3 à l\'opposée.' },
    { id: 'fluidity', icon: 'roland_fluidity.webp', name: 'Fluidité', description: `Après un changement d'arme : la compétence suivante gagne Final Power +${T.fluidityPower} et +${T.fluidityDmg * 100} % dégâts.` },
    { id: 'furioso', icon: 'roland_furioso.webp', name: 'Furioso', description: `+${T.furiosoPerHit} Furioso par touche, +${T.furiosoClashWin} en gagnant un Clash, +${T.furiosoClashLose} en le perdant. ${T.furiosoCost} permet l'ultime.` },
  ],
  notes: ['Les compétences S2 déclenchent un combo gratuit (1 Coin) si au moins une pièce touche.'],
  hooks: {
    onBattleStart(c) {
      setWeapon(c, c.self, 'mook');
    },
    onSkillUsed(c, sk) {
      const m = /^rl_(mook|allas|wheel|atelier)_s([123])$/.exec(sk.def.id);
      if (!m) return;
      const u = c.self;
      if (u.flags['fresh']) {
        sk.finalPower += T.fluidityPower;
        sk.dmgBonus += T.fluidityDmg;
        u.flags['fresh'] = false;
        c.log('Fluidité : le changement de style renforce cette compétence.', 'info', { uid: u.uid });
      }
      const w = m[1] as W;
      const n = Number(m[2]);
      const idx = ORDER.indexOf(w);
      const next = n === 1 ? w : n === 2 ? ORDER[(idx + 1) % ORDER.length] : ORDER[(idx + 2) % ORDER.length];
      if (next !== w) {
        setWeapon(c, u, next);
        u.flags['fresh'] = true;
      }
    },
    onHitDealt(c, _a, _v, sk) {
      sk.temp['hits'] = (sk.temp['hits'] ?? 0) + 1;
      c.addRes(c.self, 'furioso', T.furiosoPerHit);
    },
    onClashResult(c, _sk, won) {
      c.addRes(c.self, 'furioso', won ? T.furiosoClashWin : T.furiosoClashLose);
    },
  },
};
