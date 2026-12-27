import type { CharacterDef, CoinDef, Ctx, SkillDef, Unit } from '../../engine/types';

// =====================================================================
//  ERZA SCARLET « Titania, la Reine des Fées » — Fairy Tail.
//  Mage de Requip : 8 ARMURES, chacune bâtie sur un archétype Limbus. On change d'armure avec une défense
//  « Requip : <armure> » ; l'armure REMPLACE ses S2 / S3 (et sa S1 pour la Giant Armor).
//  Sa Magie monte chaque tour : elle paie les S3 et l'ultime « Requip : Finale ».
// =====================================================================
export const ERZA_TUNING = {
  magicMax: 100, turnGain: 12, hitGain: 2, clashGain: 6, s3Cost: 30, exCost: 100, swapHaste: 1,
  // dégâts / dégâts subis selon l'armure
  flameDmg: 0.10, purgDmg: 0.15, purgTaken: 0.10, bwDmg: 0.08, bwHaste: 2, pgDmg: 0.12, wheelDmg: 0.10, adTaken: -0.25, adDmg: -0.10, lightDmg: 0.12, hwDmgPerPoise: 0.02, hwDmgCap: 0.6, hwTurnPoise: 3, hwTurnCount: 2,
  adShield: 18, knightPoise: 1,
  // Giant Armor : la Charge monte seule et améliore S1 / S2 / S3
  chargeMax: 30, chargeTurn: 3, chargeHit: 1, chargeS1: 3, chargeS2: 6, chargeS3: 10,
  exSacrifice: 0.12, exFragile: 2,
};
const T = ERZA_TUNING;

/** index d'armure */
export const ARMORS = ['knight', 'flame', 'purgatory', 'wheel', 'adamantine', 'seraph', 'lightning', 'sea', 'wheel2', 'blackwing', 'purgatory'] as const;
const ARMOR_NAME = ['Armure de Chevalier', 'Clothe Armor', 'Flame Empress', 'Fantasia Parade Armor', 'Adamantine', 'Farewell Fairy Tail Armor', 'Giant Armor', 'Sea Empress', "Heaven's Wheel", 'Black Wing Armor', 'Purgatory Armor'];
const ARMOR_KEY = ['Bleed · Poise · Protection', 'Bleed + Burn (Bleed dominant)', 'Burn + Tremor Scorch', 'Rupture', 'Tremor + Tremor Burst', 'Bind + Paralyze', 'Charge (S1 / S2 / S3 améliorées)', 'Sinking · Sinking Deluge', 'Poise EXTRÊMEMENT positif', 'Haste · Slash Damage Up · Slash Fragility', 'Tremor · Tremor Burst · Blunt Fragility'];

const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const armor = (u: Unit): number => n(u, 'armor');
const mp = (u: Unit): number => u.res['magic'] ?? 0;
const chg = (u: Unit): number => u.res['charge'] ?? 0;
const gain = (c: Ctx, v: number): void => { c.addRes(c.self, 'magic', v); };
const tgt = (c: Ctx): Unit => c.target as Unit;
const inf = (c: Ctx, id: string, p: number, k: number, next = false): void => { if (c.target?.alive) c.addStatus(c.target, id, p, k, next ? { next: true } : undefined); };
const burst = (c: Ctx): void => { if (c.target?.alive) { c.triggerTremorBurst(c.target); c.removeStatus(c.target, 'tremor', 0, 1); } };
const scorch = (c: Ctx): void => { if (c.target?.alive) c.setFlag(c.target, 'scorch', true); };
const inArmor = (k: number) => (u: Unit): boolean => armor(u) === k;
const withMagic = (k: number) => (u: Unit): boolean => armor(u) === k && mp(u) >= T.s3Cost;
const hit = (fn: (c: Ctx) => void, text: string): CoinDef => ({ onHit: fn, headText: text });

const S3COST = { cost: { res: 'magic', amount: T.s3Cost }, costText: `${T.s3Cost} Magie` };

// ------------------------------------------------------------------ S1 (toutes armures)
const s1: SkillDef = {
  id: 'ere_s1', name: 'Fairy Cut', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'single',
  coins: [{}, { headText: 'Magie +4', onHead: (c) => gain(c, 4) }],
  afterAttack(c) { gain(c, 4); },
  description: "Deux coups d'épée précis. Head sur la 2e pièce : +4 Magie. Utilisable avec toutes les armures (sauf Giant Armor chargée).",
};

// ------------------------------------------------------------------ S2 / S3 par armure
const S2: SkillDef[] = [
  { id: 'ere_s2', name: 'Chevalier : Blade Dance', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 3, target: 'single', available: inArmor(0),
    coins: [{}, {}, hit((c) => inf(c, 'bleed', 2, 2), 'Bleed 2/2')],
    afterAttack(c) { c.addStatus(c.self, 'poise', 2, 1); },
    conditionText: ARMOR_NAME[0] + '.', description: 'Chevalier. Trois lames invoquées. Le 3e coup inflige Bleed 2/2. Elle gagne Poise 2/1.' },
  { id: 'ere_fl2', name: 'Clothe : Flame Blade', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: inArmor(1),
    coins: [hit((c) => inf(c, 'bleed', 3, 2), 'Bleed 3/2'), hit((c) => inf(c, 'bleed', 3, 2), 'Bleed 3/2'), hit((c) => inf(c, 'burn', 2, 2), 'Burn 2/2')],
    conditionText: ARMOR_NAME[1] + '.', description: 'Trois coups de lame de feu : les deux premiers infligent Bleed 3/2, le 3e Burn 2/2.' },
  { id: 'ere_hf2', name: 'Flame Empress : Cleave', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: inArmor(2),
    coins: [hit((c) => inf(c, 'burn', 3, 2), 'Burn 3/2'), hit((c) => inf(c, 'tremor', 3, 2), 'Tremor 3/2')],
    conditionText: ARMOR_NAME[2] + '.', description: 'Deux coups lourds : Burn 3/2 puis Tremor 3/2.' },
  { id: 'ere_wh2', name: 'Fantasia Parade : Wing Slash', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash', basePower: 2, coinPower: 2, target: 'single', allAtOnce: true, replaces: 'ere_s2', available: inArmor(3),
    coins: [0, 1, 2, 3, 4].map(() => ({ onHead: (c: Ctx) => inf(c, 'rupture', 1, 1), headText: 'Rupture 1/1' })),
    conditionText: ARMOR_NAME[3] + '.', description: "Les ailes dorées taillent l'ennemi : 5 petites pièces lancées d'un coup. Chaque Head inflige Rupture 1/1." },
  { id: 'ere_ad2', name: 'Adamantine : Shield Bash', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: inArmor(4),
    coins: [hit((c) => inf(c, 'tremor', 2, 2), 'Tremor 2/2'), hit((c) => inf(c, 'tremor', 2, 2), 'Tremor 2/2')],
    afterAttack(c) { c.addStatus(c.self, 'shield', T.adShield, 0); },
    conditionText: ARMOR_NAME[4] + '.', description: `Coup de bouclier : 2 pièces, chacune inflige Tremor 2/2. Elle gagne ${T.adShield} de Shield.` },
  { id: 'ere_se2', name: 'Farewell : Holy Thrust', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: inArmor(5),
    coins: [{ onHead: (c) => inf(c, 'bind', 2, 0, true), headText: 'Bind 2 (prochain tour)' }, { onHead: (c) => inf(c, 'paralyze', 1, 0, true), headText: 'Paralyze 1 (prochain tour)' }],
    conditionText: ARMOR_NAME[5] + '.', description: 'Estoc de lance : le Head de la 1re pièce inflige Bind 2, celui de la 2e Paralyze 1 (au prochain tour).' },
  { id: 'ere_li2', name: 'Giant Armor : Thunder Blade', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: (u) => armor(u) === 6 && chg(u) < T.chargeS2,
    coins: [{}, {}, {}], afterAttack(c) { c.addRes(c.self, 'charge', 3); },
    conditionText: `${ARMOR_NAME[6]}, Charge < ${T.chargeS2}.`, description: `3 coups de foudre. Elle gagne +3 Charge. Avec ${T.chargeS2} Charge, devient « Thunder Blade ↑ ».` },
  { id: 'ere_li2u', name: 'Giant Armor : Thunder Blade ↑', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s2', cost: { res: 'charge', amount: T.chargeS2 }, costText: `${T.chargeS2} Charge`, available: (u) => armor(u) === 6 && chg(u) >= T.chargeS2,
    coins: [{}, {}, {}, {}, {}], allAtOnce: true,
    conditionText: `${ARMOR_NAME[6]}, ${T.chargeS2} Charge.`, description: `Version chargée : 5 coups de foudre d'un coup. Consomme ${T.chargeS2} Charge.` },
  { id: 'ere_sea2', name: 'Sea Empress : Tide Strike', slot: 's2', sin: 'gloom', kind: 'attack', damageType: 'pierce', basePower: 3, coinPower: 3, target: 'single', replaces: 'ere_s2', available: inArmor(7),
    coins: [hit((c) => inf(c, 'sinking', 2, 2), 'Sinking 2/2'), hit((c) => inf(c, 'sinking', 2, 2), 'Sinking 2/2'), hit((c) => inf(c, 'sinking', 2, 2), 'Sinking 2/2')],
    conditionText: ARMOR_NAME[7] + '.', description: 'Trois coups de trident : chacun inflige Sinking 2/2.' },
];

const S3: SkillDef[] = [
  { id: 'ere_s3', name: "Titania's Rampage", slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 4, coinPower: 4, target: 'single', ...S3COST, available: withMagic(0),
    coins: [{}, {}, {}, hit((c) => inf(c, 'bleed', 3, 2), 'Bleed 3/2')],
    afterAttack(c) { c.addStatus(c.self, 'protection', 2, 0, { next: true }); c.addStatus(c.self, 'poise', 2, 1); },
    conditionText: `${ARMOR_NAME[0]}. ${T.s3Cost} Magie.`, description: `4 pièces tranchantes, la dernière inflige Bleed 3/2. Elle gagne Protection 2 (prochain tour) et Poise 2/1. Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_fl3', name: 'Clothe : Crimson Slash', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash', basePower: 5, coinPower: 6, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(1),
    coins: [hit((c) => inf(c, 'bleed', 4, 3), 'Bleed 4/3'), hit((c) => inf(c, 'burn', 3, 2), 'Burn 3/2'), hit((c) => inf(c, 'bleed', 4, 3), 'Bleed 4/3')],
    conditionText: `${ARMOR_NAME[1]}. ${T.s3Cost} Magie.`, description: `3 pièces lourdes : Bleed 4/3, Burn 3/2, Bleed 4/3. Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_hf3', name: 'Flame Empress : Scorching Blade', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 5, coinPower: 6, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(2),
    coins: [hit((c) => inf(c, 'burn', 4, 2), 'Burn 4/2'), hit((c) => inf(c, 'tremor', 4, 2), 'Tremor 4/2'), hit((c) => { scorch(c); burst(c); }, 'Tremor Burst - Scorch')],
    conditionText: `${ARMOR_NAME[2]}. ${T.s3Cost} Magie.`, description: `3 pièces : Burn 4/2, Tremor 4/2, puis TREMOR BURST — SCORCH (convertit le Burn de la cible en dégâts fixes). Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_wh3', name: 'Fantasia Parade : Judgement Rain', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 3, target: 'all', allAtOnce: true, replaces: 'ere_s3', ...S3COST, available: withMagic(3),
    coins: [0, 1, 2, 3].map(() => hit((c: Ctx) => inf(c, 'rupture', 2, 1), 'Rupture 2/1')),
    conditionText: `${ARMOR_NAME[3]}. ${T.s3Cost} Magie.`, description: `Une pluie de lames dorées frappe TOUS les ennemis : 4 pièces chacun, chaque coup inflige Rupture 2/1. Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_ad3', name: 'Adamantine : Bulwark Quake', slot: 's3', sin: 'sloth', kind: 'attack', damageType: 'blunt', basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(4),
    coins: [hit((c) => inf(c, 'tremor', 3, 2), 'Tremor 3/2'), hit((c) => inf(c, 'tremor', 3, 2), 'Tremor 3/2'), hit((c) => { inf(c, 'tremor', 3, 2); burst(c); }, 'Tremor 3/2 + Burst')],
    afterAttack(c) { c.addStatus(c.self, 'shield', T.adShield * 2, 0); },
    conditionText: `${ARMOR_NAME[4]}. ${T.s3Cost} Magie.`, description: `3 pièces contondantes, chacune inflige Tremor 3/2 ; la dernière déclenche TREMOR BURST. Elle gagne ${T.adShield * 2} de Shield. Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_se3', name: 'Farewell : Radiant Lance', slot: 's3', sin: 'pride', kind: 'attack', damageType: 'pierce', basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(5),
    coins: [{ onHead: (c) => inf(c, 'bind', 3, 0, true), headText: 'Bind 3' }, { onHead: (c) => inf(c, 'bind', 3, 0, true), headText: 'Bind 3' }, { onHead: (c) => inf(c, 'paralyze', 2, 0, true), headText: 'Paralyze 2' }],
    conditionText: `${ARMOR_NAME[5]}. ${T.s3Cost} Magie.`, description: `3 pièces de lance : les Head des 2 premières infligent Bind 3, celui de la 3e Paralyze 2 (prochain tour). Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_li3', name: 'Giant Armor : Lightning Lance', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'pierce', basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s3', ...S3COST, available: (u) => withMagic(6)(u) && chg(u) < T.chargeS3,
    coins: [{}, {}, {}], afterAttack(c) { c.addRes(c.self, 'charge', 4); },
    conditionText: `${ARMOR_NAME[6]}, Charge < ${T.chargeS3}. ${T.s3Cost} Magie.`, description: `3 pièces de foudre. +4 Charge. Avec ${T.chargeS3} Charge, devient « Lightning Lance ↑ ». Coûte ${T.s3Cost} Magie.` },
  { id: 'ere_li3u', name: 'Giant Armor : Lightning Lance ↑', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'pierce', basePower: 6, coinPower: 8, target: 'single', replaces: 'ere_s3', allAtOnce: true, cost: { res: 'charge', amount: T.chargeS3 }, costText: `${T.chargeS3} Charge`,
    available: (u) => armor(u) === 6 && mp(u) >= T.s3Cost && chg(u) >= T.chargeS3,
    coins: [{}, {}, {}, {}], beforeAttack(c) { c.addRes(c.self, 'magic', -T.s3Cost); },
    conditionText: `${ARMOR_NAME[6]}, ${T.chargeS3} Charge et ${T.s3Cost} Magie.`, description: `Version chargée : 4 énormes pièces de foudre d'un coup. Consomme ${T.chargeS3} Charge et ${T.s3Cost} Magie.` },
  { id: 'ere_sea3', name: 'Sea Empress : Sinking Deluge', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'pierce', basePower: 3, coinPower: 4, target: 'all', allAtOnce: true, replaces: 'ere_s3', ...S3COST, available: withMagic(7),
    coins: [0, 1, 2].map(() => hit((c: Ctx) => inf(c, 'sinking', 3, 2), 'Sinking 3/2')),
    afterAttack(c) { for (const e of c.enemiesOf(c.self)) { const s = e.statuses['sinking']; if (e.alive && s) c.changeSp(e, -Math.round(s.potency * 2), 'Sinking Deluge'); } },
    conditionText: `${ARMOR_NAME[7]}. ${T.s3Cost} Magie.`, description: `Un déluge sur TOUS les ennemis : 3 pièces chacun, chacune inflige Sinking 3/2. Ensuite chaque ennemi perd des Sanity égaux à 2 × sa Potency de Sinking. Coûte ${T.s3Cost} Magie.` },
];


// ------------------------------------------------------------------ Heaven's Wheel (Poise extrêmement positif)
const poiseUp = (c: Ctx, p: number, k: number): void => { c.addStatus(c.self, 'poise', p, k, { capPotency: 99 }); };
const HW2: SkillDef = { id: 'ere_hw2', name: "Heaven's Wheel : Circle Sword", slot: 's2', sin: 'pride', kind: 'attack', damageType: 'slash', basePower: 2, coinPower: 3, target: 'single', allAtOnce: true, replaces: 'ere_s2', available: inArmor(8),
  coins: [0, 1, 2, 3, 4].map(() => ({ onHit: (c: Ctx) => poiseUp(c, 1, 1), headText: 'Poise +1/+1' })),
  conditionText: ARMOR_NAME[8] + '.', description: "Une roue d'épées glacées : 5 pièces lancées d'un coup. Chaque coup donne Poise +1/+1 à Erza." };
const HW3: SkillDef = { id: 'ere_hw3', name: 'Heaven\'s Wheel : Blumenblatt', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 4, target: 'all', allAtOnce: true, replaces: 'ere_s3', ...S3COST, available: withMagic(8),
  coins: [0, 1, 2, 3].map(() => ({ onHit: (c: Ctx) => poiseUp(c, 2, 1), headText: 'Poise +2/+1' })),
  conditionText: ARMOR_NAME[8] + `. ${T.s3Cost} Magie.`, description: `« Blumenblatt ! » Des centaines d'épées frappent TOUS les ennemis : 4 pièces chacun, chaque coup donne Poise +2/+1 à Erza. Coûte ${T.s3Cost} Magie.` };


// ------------------------------------------------------------------ Black Wing (Haste + Slash Power Up + Slash Fragility)
const BW2: SkillDef = { id: 'ere_bw2', name: 'Black Wing : Dark Flight Slash', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 3, coinPower: 4, target: 'single', replaces: 'ere_s2', available: inArmor(9),
  coins: [hit((c) => inf(c, 'slash_fragility', 2, 0), 'Slash Fragility 2'), hit((c) => inf(c, 'slash_fragility', 2, 0), 'Slash Fragility 2'), hit((c) => inf(c, 'slash_fragility', 2, 0), 'Slash Fragility 2')],
  afterAttack(c) { c.addStatus(c.self, 'haste', 2, 0, { next: true }); },
  conditionText: ARMOR_NAME[9] + '.', description: "Elle fond sur sa cible : 3 coups d'épée, chacun inflige Slash Fragility 2 (dégâts Slash subis +20 %). +2 Haste au prochain tour." };
const BW3: SkillDef = { id: 'ere_bw3', name: 'Black Wing : Midnight Rend', slot: 's3', sin: 'envy', kind: 'attack', damageType: 'slash', basePower: 4, coinPower: 5, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(9),
  coins: [0, 1, 2, 3].map(() => hit((c: Ctx) => inf(c, 'slash_fragility', 1, 0), 'Slash Fragility 1')),
  afterAttack(c) { c.addStatus(c.self, 'haste', 3, 0, { next: true }); c.addStatus(c.self, 'slash_damage_up', 3, 0, { next: true }); },
  conditionText: ARMOR_NAME[9] + `. ${T.s3Cost} Magie.`, description: `4 coups tranchants, chacun inflige Slash Fragility 1. Elle gagne +3 Haste et Slash Damage Up 3 au prochain tour. Coûte ${T.s3Cost} Magie.` };

// ------------------------------------------------------------------ Purgatory (Tremor + Tremor Burst + Blunt Fragility)
const PG2: SkillDef = { id: 'ere_pg2', name: 'Purgatory : Spiked Sweep', slot: 's2', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 3, coinPower: 5, target: 'single', replaces: 'ere_s2', available: inArmor(10),
  coins: [hit((c) => inf(c, 'tremor', 3, 2), 'Tremor 3/2'), hit((c) => { inf(c, 'tremor', 3, 2); inf(c, 'blunt_fragility', 2, 0); }, 'Tremor 3/2 + Blunt Fragility 2')],
  conditionText: ARMOR_NAME[10] + '.', description: "Balayage de l'épée géante : 2 grosses pièces contondantes, chacune inflige Tremor 3/2 ; la 2e inflige aussi Blunt Fragility 2." };
const PG3: SkillDef = { id: 'ere_pg3', name: 'Purgatory : Giant Sword Descent', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt', basePower: 5, coinPower: 7, target: 'single', replaces: 'ere_s3', ...S3COST, available: withMagic(10),
  coins: [hit((c) => inf(c, 'tremor', 4, 2), 'Tremor 4/2'), hit((c) => inf(c, 'tremor', 4, 2), 'Tremor 4/2'), hit((c) => { inf(c, 'blunt_fragility', 3, 0); burst(c); }, 'Blunt Fragility 3 + Tremor Burst')],
  conditionText: ARMOR_NAME[10] + `. ${T.s3Cost} Magie.`, description: `3 pièces écrasantes : Tremor 4/2 ×2, puis Blunt Fragility 3 et TREMOR BURST. Coûte ${T.s3Cost} Magie.` };

// ------------------------------------------------------------------ Giant Armor : S1 chargée
const li1u: SkillDef = {
  id: 'ere_li1u', name: 'Giant Armor : Thunder Cut ↑', slot: 's1', sin: 'envy', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', replaces: 'ere_s1', cost: { res: 'charge', amount: T.chargeS1 }, costText: `${T.chargeS1} Charge`,
  available: (u) => armor(u) === 6 && chg(u) >= T.chargeS1, coins: [{}, {}, {}],
  conditionText: `${ARMOR_NAME[6]}, ${T.chargeS1} Charge.`,
  description: `Version chargée de Fairy Cut : 3 pièces de foudre. Consomme ${T.chargeS1} Charge.`,
};

// ------------------------------------------------------------------ Défenses : Requip
const requipTo = (k: number): SkillDef => ({
  id: `ere_def${k}`, name: `Requip : ${ARMOR_NAME[k]}`, pickGroup: 'requip', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'slash',
  basePower: 3, coinPower: 3, target: 'self', coins: [{}], available: (u) => armor(u) !== k,
  conditionText: `Armure : ${ARMOR_KEY[k]}.`,
  description: `Elle esquive en revêtant l'armure ${ARMOR_NAME[k]} (${ARMOR_KEY[k]}). +${T.swapHaste} Haste au prochain tour. Parade réussie : +8 Magie.`,
  onUse(c) {
    c.self.flags['armor'] = k;
    c.addStatus(c.self, 'haste', T.swapHaste, 0, { next: true });
    c.log(`ERZA : « Requip ! » — ${ARMOR_NAME[k]}.`, 'info', { uid: c.self.uid });
  },
  onClashWin(c) { gain(c, 8); },
});

// ------------------------------------------------------------------ EX : Requip Finale (effet selon l'armure)
const finaleHit = (c: Ctx): void => {
  switch (armor(c.self)) {
    case 0: inf(c, 'bleed', 3, 3); c.addStatus(c.self, 'poise', 2, 1); break;
    case 1: inf(c, 'bleed', 5, 3); inf(c, 'burn', 3, 3); break;
    case 2: inf(c, 'burn', 5, 3); inf(c, 'tremor', 4, 2); scorch(c); burst(c); break;
    case 3: inf(c, 'rupture', 3, 2); break;
    case 4: inf(c, 'tremor', 4, 3); burst(c); break;
    case 5: inf(c, 'bind', 3, 0, true); inf(c, 'paralyze', 2, 0, true); break;
    case 6: c.addRes(c.self, 'charge', 4); break;
    case 8: poiseUp(c, 4, 2); break;
    case 9: inf(c, 'slash_fragility', 3, 0); c.addStatus(c.self, 'haste', 2, 0, { next: true }); break;
    case 10: inf(c, 'tremor', 5, 3); inf(c, 'blunt_fragility', 3, 0); burst(c); break;
    default: inf(c, 'sinking', 5, 3); break;
  }
};
const ex: SkillDef = {
  id: 'ere_ex', name: 'Requip : Finale', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 6, coinPower: 8, target: 'single', cost: { res: 'magic', amount: T.exCost }, costText: `${T.exCost} Magie`,
  available: (u) => mp(u) >= T.exCost, coins: [hit(finaleHit, 'Effet de l\'armure'), hit(finaleHit, 'Effet de l\'armure'), hit(finaleHit, 'Effet de l\'armure'), hit(finaleHit, 'Effet de l\'armure')],
  conditionText: `${T.exCost} Magie (jauge pleine).`,
  description: `Son attaque ultime : 4 pièces dévastatrices ; chaque coup applique l'EFFET SIGNATURE de l'armure portée (Bleed/Burn, Rupture, Tremor Burst, Bind/Paralyze, Charge, Sinking...). Elle sacrifie ${T.exSacrifice * 100} % de ses PV max et subit Fragile ${T.exFragile} au prochain tour. Coûte ${T.exCost} Magie.`,
  afterAttack(c) {
    const u = c.self;
    c.damageFixed(u, Math.max(1, Math.round(u.maxHp * T.exSacrifice)), null, 'Requip : Finale', { ignoreShield: true, noStagger: true });
    if (!u.alive) return;
    c.addStatus(u, 'fragile', T.exFragile, 0, { next: true });
  },
};

const PASSIVES = [
  { id: 'requip', name: 'Requip', description: "8 armures, chacune bâtie sur un archétype Limbus. La défense « Requip : … » change d'armure (+1 Haste). L'armure remplace ses S2 et S3." },
  { id: 'magic', name: 'Réserve de Magie', description: `+${T.turnGain} Magie par tour, +${T.hitGain} par coup, +${T.clashGain} par Clash gagné (max ${T.magicMax}). Paie les S3 (${T.s3Cost}) et l'ultime (${T.exCost}).` },
  { id: 'knight', name: 'Armure de Chevalier', description: `Bleed, Poise, Protection. Début de tour : +${T.knightPoise} Poise (1 Count).` },
  { id: 'flame', name: 'Clothe Armor', description: `Bleed + Burn, Bleed dominant. Dégâts +${T.flameDmg * 100} %.` },
  { id: 'hellfire', name: 'Flame Empress', description: `Burn + Tremor Scorch. Dégâts +${T.purgDmg * 100} %, dégâts subis +${T.purgTaken * 100} %.` },
  { id: 'sun', name: 'Fantasia Parade Armor', description: `Rupture, S3 de zone. Dégâts +${T.wheelDmg * 100} %.` },
  { id: 'wheel', name: "Heaven's Wheel", description: `Poise EXTRÊMEMENT positif : +${T.hwTurnPoise} Poise (${T.hwTurnCount} Count) par tour, dégâts +${T.hwDmgPerPoise * 100} % par Poise (max +${T.hwDmgCap * 100} %), ses S2 / S3 donnent encore du Poise. Beaucoup de critiques.` },
  { id: 'adamantine', name: 'Adamantine', description: `Tremor et Tremor Burst. Dégâts subis ${T.adTaken * 100} %, dégâts infligés ${T.adDmg * 100} %. Ses coups donnent du Shield.` },
  { id: 'seraph', name: 'Farewell Fairy Tail Armor', description: 'Bind + Paralyze : elle ralentit et bride le Coin Power des ennemis.' },
  { id: 'lightning', name: 'Giant Armor', description: `Charge : +${T.chargeTurn} par tour, +${T.chargeHit} par coup. À ${T.chargeS1} / ${T.chargeS2} / ${T.chargeS3} Charge, ses S1 / S2 / S3 deviennent des versions améliorées. Dégâts +${T.lightDmg * 100} % si Charge ≥ ${T.chargeS2}.` },
  { id: 'sea', name: 'Sea Empress', description: 'Sinking : chaque coup noie un peu plus ; la S3 « Sinking Deluge » frappe tous les ennemis et leur fait perdre de la Sanity.' },
  { id: 'blackwing', name: 'Black Wing Armor', description: `Haste, Slash Damage Up et Slash Fragility : elle frappe vite et fait subir plus de dégâts Slash. +${T.bwHaste} Haste par tour, dégâts +${T.bwDmg * 100} %.` },
  { id: 'purgatory', name: 'Purgatory Armor', description: `Tremor, Tremor Burst et Blunt Fragility. Une épée géante qui fait trembler puis écrase. Dégâts +${T.pgDmg * 100} %.` },
  { id: 'finale', name: 'Requip : Finale', description: `À ${T.exCost} Magie : 4 coups qui appliquent l'effet signature de l'armure portée, contre ${T.exSacrifice * 100} % de ses PV max.` },
];

export const erza: CharacterDef = {
  id: 'erza', name: 'Erza', title: 'Titania, la Reine des Fées', franchise: 'Fairy Tail', color: '#c1272d',
  source: 'Fairy Tail (adaptation)', official: false,
  description: "Mage de Requip de Fairy Tail. Elle change d'armure avec sa défense : 8 armures, chacune dédiée à un statut (Bleed/Burn, Rupture, Tremor, Bind/Paralyze, Charge, Sinking...). Sa Magie monte chaque tour pour libérer son ultime.",
  hp: 220, speed: [3, 6], defense: 50, offense: 55, staggerThresholds: [50],
  res: { slash: 0.8, pierce: 1, blunt: 1.1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  pickGroups: { requip: { name: 'Requip !', iconId: 'ere_requip', description: "Elle esquive en changeant d'armure : ouvre le menu des armures (+1 Haste au prochain tour, +8 Magie sur parade réussie). Chaque armure remplace ses S2 / S3." } },
  skills: [s1, li1u, ...S2, ...S3, HW2, HW3, BW2, BW3, PG2, PG3, ...ARMORS.map((_, k) => requipTo(k)), ex],
  resources: [
    { key: 'magic', label: 'Magie', max: T.magicMax, initial: 20, color: '#e0463c', counter: true, desc: `+${T.turnGain} par tour, +${T.hitGain} par coup, +${T.clashGain} par Clash gagné. Paie les S3 (${T.s3Cost}) et l'ultime (${T.exCost}).` },
    { key: 'charge', label: 'Charge', max: T.chargeMax, initial: 0, color: '#f2c230', counter: true, desc: `Armure Giant Armor : +${T.chargeTurn} par tour, +${T.chargeHit} par coup. Améliore S1 / S2 / S3.` },
  ],
  statuses: [],
  passives: PASSIVES.map((p) => ({ ...p, icon: `erza_${p.id}.webp` })),
  notes: ["Changer d'armure se fait avec la défense « Requip : … » : prévois l'armure du tour suivant."],
  hooks: {
    onTurnStart(c) {
      gain(c, T.turnGain);
      if (armor(c.self) === 6) c.addRes(c.self, 'charge', T.chargeTurn);
      if (armor(c.self) === 0) c.addStatus(c.self, 'poise', T.knightPoise, 1);
      if (armor(c.self) === 9) c.addStatus(c.self, 'haste', T.bwHaste, 0);
      if (armor(c.self) === 8) c.addStatus(c.self, 'poise', T.hwTurnPoise, T.hwTurnCount, { capPotency: 99 });
    },
    onHitDealt(c) { gain(c, T.hitGain); if (armor(c.self) === 6) c.addRes(c.self, 'charge', T.chargeHit); },
    onClashResult(c, _sk, won) { if (won) gain(c, T.clashGain); },
    damageDealtMod(c) {
      switch (armor(c.self)) {
        case 1: return T.flameDmg;
        case 2: return T.purgDmg;
        case 3: return T.wheelDmg;
        case 4: return T.adDmg;
        case 6: return chg(c.self) >= T.chargeS2 ? T.lightDmg : 0;
        case 9: return T.bwDmg;
        case 10: return T.pgDmg;
        case 8: return Math.min(T.hwDmgCap, c.potency(c.self, 'poise') * T.hwDmgPerPoise);
        default: return 0;
      }
    },
    damageTakenMod(c) {
      const a = armor(c.self);
      return a === 2 ? T.purgTaken : a === 4 ? T.adTaken : 0;
    },
  },
};
