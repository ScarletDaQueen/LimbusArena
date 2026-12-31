import type { CharacterDef, Ctx, SkillDef, SkillRuntime, SpellDef, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  ZANI — Wuthering Waves (kit écrit par l'utilisateur, adapté au moteur)
//  Pride / Sloth. Mots-clés : Spectro, Spectro Frazzle, Tremor, Tremor Burst, charge unique : INFERNO.
//  • INFERNO (charge) : +1 par tour. L'EX « Inferno » est toujours utilisable : elle change de FORME.
//    Chaque tour passé en forme consomme 3 charges ; sans assez de charges la forme s'arrête.
//    En forme : S1 → Daybreak : Reuse, S2 → Heavy Slashes (Reuse), S3 → Sunrise Cataclysm.
//  • SPECTRO FRAZZLE : toutes ses attaques sont Spectro. À chaque pièce de Zani qui touche une cible avec Frazzle :
//    dégâts fixes = Potency, puis Count −1 converti en +1 Tremor Potency.
// =====================================================================
export const ZANI_TUNING = {
  infernoMax: 30, infernoStart: 3, infernoPerTurn: 1, infernoUpkeep: 3,
  s1Tremor: 3, s1TremorCount: 4, s1ReusePower: 16, s1Frazzle: 2, s1FrazzleCount: 2,
  s2Tremor: 4, s2TremorCount: 2, s2Frazzle: 3, s2FrazzleCount: 3, s2Bursts: 2,
  s3TremorAt: 16, s3Bonus: 32, s3Frazzle: 4, s3FrazzleCount: 3,
  staggerAt: 20,
  defFrazzle: 2, defFrazzleCount: 2, defTremor: 4, defTremorCount: 4,
  infernoTakenMod: 0.25,
};
const T = ZANI_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const inferno = (u: Unit): boolean => !!u.flags['inf'];
const tremorOf = (c: Ctx, v: Unit): number => c.potency(v, 'tremor');
const frazzle = (c: Ctx, pot: number, cnt: number): void => { c.addStatus(tgt(c), 'frazzle', pot, cnt); };
const tremor = (c: Ctx, pot: number, cnt: number): void => { c.addStatus(tgt(c), 'tremor', pot, cnt); };
const burst = (c: Ctx, times = 1): void => { for (let i = 0; i < times; i++) c.triggerTremorBurst(tgt(c)); };

// ---------------------------------------------------------------- S1
const s1: SkillDef = {
  id: 'zn_s1', name: 'Daybreak', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 8, coinPower: 6, target: 'single', available: (u) => !inferno(u),
  coins: [{ onHit: (c) => tremor(c, T.s1Tremor, T.s1TremorCount), headText: `${T.s1Tremor} Tremor / ${T.s1TremorCount} Count.` }],
  description: `Un coup violent (1 pièce, Spectro). Sloth. Inflige ${T.s1Tremor} Tremor (${T.s1TremorCount} Count).`,
};
const s1i: SkillDef = {
  id: 'zn_s1i', name: 'Daybreak : Reuse', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 8, coinPower: 6, target: 'single', replaces: 'zn_s1', available: (u) => inferno(u),
  coins: [
    { onHit: (c) => tremor(c, T.s1Tremor, T.s1TremorCount) },
    { power: 6 + T.s1ReusePower, onHit: (c) => { burst(c); frazzle(c, T.s1Frazzle, T.s1FrazzleCount); }, headText: `Tremor Burst et ${T.s1Frazzle}/${T.s1FrazzleCount} Spectro Frazzle.` },
  ],
  conditionText: 'Inferno : remplace Daybreak.',
  description: `INFERNO. Elle réutilise la pièce : une seconde pièce à +${T.s1ReusePower} de Coin Power déclenche un Tremor Burst et inflige ${T.s1Frazzle}/${T.s1FrazzleCount} Spectro Frazzle.`,
};

// ---------------------------------------------------------------- S2
const heavy = (): SkillDef['coins'] => [0, 1, 2, 3].map(() => ({ onHit: (c: Ctx) => tremor(c, T.s2Tremor, T.s2TremorCount) }));
const s2: SkillDef = {
  id: 'zn_s2', name: 'Heavy Slashes', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', available: (u) => !inferno(u),
  coins: heavy(),
  description: `Zani charge son coup avant de frapper 4 fois violemment (Spectro). Sloth. Chaque pièce inflige ${T.s2Tremor} Tremor (${T.s2TremorCount} Count).`,
};
const reuseTail = (): SkillDef['coins'][number] => ({
  unbreakable: true,
  onHit: (c) => { burst(c, T.s2Bursts); frazzle(c, T.s2Frazzle, T.s2FrazzleCount); },
  headText: `Tremor Burst ×${T.s2Bursts} puis ${T.s2Frazzle}/${T.s2FrazzleCount} Spectro Frazzle.`,
});
const s2i: SkillDef = {
  id: 'zn_s2i', name: 'Heavy Slashes : Reuse', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', replaces: 'zn_s2', available: (u) => inferno(u),
  coins: [...heavy(), reuseTail()],
  conditionText: 'Inferno : remplace Heavy Slashes.',
  description: `INFERNO. La dernière pièce est réutilisée en Unbreakable : elle déclenche ${T.s2Bursts} Tremor Burst puis inflige ${T.s2Frazzle}/${T.s2FrazzleCount} Spectro Frazzle.`,
};

// ---------------------------------------------------------------- S3
const clockCoin = (): SkillDef['coins'][number] => ({
  unbreakable: true,
  onHit: (c) => { burst(c); frazzle(c, T.s3Frazzle, T.s3FrazzleCount); },
  headText: 'Tremor Burst assuré et Spectro Frazzle.',
});
const s3Use = (c: Ctx, sk: SkillRuntime): void => {
  // +32 Coin Power si l'ennemi a au moins 16 de Tremor.
  if (c.target && tremorOf(c, c.target) >= T.s3TremorAt) sk.coins.forEach((k) => (k.power += T.s3Bonus));
};
const clockText = `Zani saute, fait apparaître une horloge de sa magie et abat un énorme coup (1 pièce Unbreakable). Pride. +${T.s3Bonus} Coin Power si la cible a ${T.s3TremorAt}+ Tremor. Tremor Burst assuré et ${T.s3Frazzle}/${T.s3FrazzleCount} Spectro Frazzle.`;
const s3: SkillDef = {
  id: 'zn_s3', name: 'Chronos Descent', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'blunt', pickGroup: 'clock',
  basePower: 14, coinPower: 10, target: 'single', available: (u) => !inferno(u),
  coins: [clockCoin()], onUse: s3Use, description: clockText,
};
const s3u: SkillDef = {
  ...s3, id: 'zn_s3u', name: 'Chronos Descent (Unclashable)', unclashable: true,
  description: `${clockText} Version UNCLASHABLE : ne peut pas être clashée.`,
};
const s3i: SkillDef = {
  id: 'zn_s3i', name: 'Chronos Descent : Overdrive', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'blunt',
  basePower: 14, coinPower: 10, target: 'single', replaces: 'zn_s3', available: (u) => inferno(u),
  coins: [
    clockCoin(),
    {
      unbreakable: true,
      onHit: (c) => {
        burst(c); frazzle(c, T.s3Frazzle, T.s3FrazzleCount);
        if (tremorOf(c, tgt(c)) >= T.staggerAt) { c.log(`${c.def(tgt(c)).name} est brisé par le Tremor : Stagger forcé !`, 'info'); c.forceStagger(tgt(c)); }
      },
      headText: `Réutilise la pièce de la S3. Si la cible a ${T.staggerAt}+ Tremor : Stagger obligatoire (1 tour).`,
    },
  ],
  // Heavy Slashes : Reuse part d'abord en ATTAQUE pure (sans clash), puis seule l'horloge est clashée.
  onUse(c, sk) {
    const t = c.target;
    if (!t) return;
    c.log('Zani enchaîne ses Heavy Slashes : Reuse avant de sauter.', 'info', { uid: c.self.uid });
    c.useFree(c.self, 'zn_s2i', t);
    if (t.alive && tremorOf(c, t) >= T.s3TremorAt) sk.coins.forEach((k) => (k.power += T.s3Bonus));
  },
  conditionText: 'Inferno : remplace Chronos Descent.',
  description: `INFERNO. Zani enchaîne d'abord ses Heavy Slashes : Reuse en ATTAQUE (sans clash), puis son Chronos Descent (+${T.s3Bonus} Coin Power si la cible a ${T.s3TremorAt}+ Tremor), puis réutilise la pièce de l'horloge. Si la cible a ${T.staggerAt}+ Tremor : elle est mise en Stagger, obligatoirement, pour 1 tour.`,
};

// ---------------------------------------------------------------- SORT : INFERNO
const SPELLS: SpellDef[] = [
  {
    id: 'inferno', name: 'Inferno', cooldown: 0,
    description: `Gratuit. Zani passe en forme INFERNO dès ce tour : ses compétences changent. Chaque tour en forme consomme ${T.infernoUpkeep} charges d'Inferno (+${T.infernoPerTurn} charge par tour). Sans assez de charges, la forme s'arrête.`,
    available: (u) => !inferno(u),
    use(c) {
      c.setFlag(c.self, 'inf', 1);
      c.log('Zani : « Inferno ! » Sa forme change.', 'transform', { uid: c.self.uid });
    },
  },
];

// ---------------------------------------------------------------- DEF
const counter = (c: Ctx): void => {
  const t = c.target;
  if (!t || !t.alive) return;
  c.addStatus(t, 'frazzle', T.defFrazzle, T.defFrazzleCount);
  c.addStatus(t, 'tremor', T.defTremor, T.defTremorCount);
  c.log(`Zani contre : ${T.defFrazzle}/${T.defFrazzleCount} Spectro Frazzle et ${T.defTremor}/${T.defTremorCount} Tremor.`, 'info', { uid: c.self.uid });
};
const def: SkillDef = {
  id: 'zn_def', name: 'Standard Defense Protocol', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 6, coinPower: 6, target: 'self', coins: [{ unbreakable: true }],
  description: `Contre (1 pièce Unbreakable). Elle riposte : ${T.defFrazzle}/${T.defFrazzleCount} Spectro Frazzle et ${T.defTremor}/${T.defTremorCount} Tremor sur son agresseur.`,
  onClashWin: counter,
  onClashLose: counter,
};

// ---------------------------------------------------------------- Statut unique
const frazzleStatus: StatusDef = {
  id: 'frazzle', name: 'Spectro Frazzle', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
  desc: "Tremor unique. À chaque coup Spectro de Zani : dégâts fixes = Potency, puis 1 Count est converti en 1 Tremor Potency. Le Count diminue aussi de 1 par tour.",
  onTurnEnd(c, owner) { c.removeStatus(owner, 'frazzle', 0, 1); },
};

export const zani: CharacterDef = {
  id: 'zani', name: 'Zani', title: 'The Sentinel of Dawn', franchise: 'Wuthering Waves', color: '#e8c35a',
  source: 'Wuthering Waves (kit de l\'utilisateur)', official: false,
  description: "Une sentinelle Spectro qui fait trembler ses ennemis jusqu'à les briser. Chaque coup nourrit le Tremor, le Frazzle le convertit, et Inferno libère une version bien plus violente de son kit.",
  hp: 240, speed: [3, 6], defense: 56, offense: 60, staggerThresholds: [50],
  res: { slash: 1, pierce: 0.25, blunt: 2 },
  sinRes: { wrath: 1, lust: 1, sloth: 0.75, gluttony: 1, gloom: 1, pride: 0.75, envy: 1 },
  skills: [s1, s1i, s2, s2i, s3, s3u, s3i, def],
  spells: SPELLS,
  spellButton: { name: 'Spells', iconId: 'zn_spells', description: 'Active Inferno avant ta carte (gratuit) : ta compétence choisie passe en version Inferno.' },
  pickGroups: { clock: { name: 'Chronos Descent', iconId: 'zn_s3', description: "L'horloge de Zani : choisis la version clashable ou la version UNCLASHABLE." } },
  statuses: [frazzleStatus],
  resources: [
    { key: 'inferno', label: 'Inferno', max: T.infernoMax, initial: 0, color: '#e8c35a', counter: true, desc: `+${T.infernoPerTurn} par tour. L'EX Inferno change sa forme ; chaque tour en forme consomme ${T.infernoUpkeep} charges.` },
  ],
  passives: [
    { id: 'frazzle', icon: 'zani_frazzle.webp', name: 'Spectro Frazzle', description: "Toutes ses attaques sont Spectro. À chaque pièce qui touche une cible avec Frazzle : dégâts fixes = Potency, puis 1 Count devient 1 Tremor Potency." },
    { id: 'inferno', icon: 'zani_inferno.webp', name: 'Inferno', description: `+${T.infernoPerTurn} charge par tour. En forme Inferno, chaque tour consomme ${T.infernoUpkeep} charges ; sans elles, la forme s'arrête.` },
    { id: 'quick', icon: 'zani_quick.webp', name: 'Quick Response', description: `Elle commence le combat avec ${T.infernoStart} charges d'Inferno.` },
    { id: 'fear', icon: 'zani_fear.webp', name: 'Fear No Pain', description: `En forme Inferno : dégâts subis −${T.infernoTakenMod * 100} %.` },
  ],
  notes: ["Sprites à venir. Ses compétences Inferno remplacent S1, S2 et S3 tant que la forme est active."],
  hooks: {
    onBattleStart(c) { c.addRes(c.self, 'inferno', T.infernoStart); },
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, 'inferno', T.infernoPerTurn);
      if (!inferno(u)) return;
      if (c.getRes(u, 'inferno') >= T.infernoUpkeep) c.addRes(u, 'inferno', -T.infernoUpkeep);
      else { u.flags['inf'] = 0; c.log('Zani manque de charges : la forme Inferno s’arrête.', 'info', { uid: u.uid }); }
    },
    onHitDealt(c, _amount, victim, sk) {
      if (sk.def.target === 'self' || sk.def.kind !== 'attack') return;
      const f = victim.statuses['frazzle'];
      if (!f || !victim.alive) return;
      c.damageFixed(victim, f.potency, c.self, 'Spectro Frazzle');
      c.removeStatus(victim, 'frazzle', 0, 1);
      c.addStatus(victim, 'tremor', 1, 1);
    },
    damageTakenMod(c) { return inferno(c.self) ? -T.infernoTakenMod : 0; },
  },
};
