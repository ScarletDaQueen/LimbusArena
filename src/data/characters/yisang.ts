import type { CharacterDef, CoinDef, CoinRuntime, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  YI SANG — The House of Spiders: The Index Nursefather
//  Source : fiche Prydwen (kit officiel). Seules les valeurs numériques / la mise en forme PvP sont adaptées.
//  Mécaniques : Mark of the Prescript, Grace/Unlock, Procuration [Hermes] -> Furioso-Replica (9 coins),
//  Poise, Sinking, armes aléatoires par pièce (Oracle Device [Caduceus]), Wound-casing Mask / Sizzling Wound.
// =====================================================================
export const YISANG_TUNING = {
  hp: 240,
  res: { slash: 0.25, pierce: 2, blunt: 1 } as const, // officielles : Slash Ineff. / Pierce Fatal / Blunt Normal
  graceThresholds: [3, 6, 9], // Unlock I / II / III
  graceMax: 9,
  hermesMax: 9,
  /** Procuration [Hermes] gagnable par tour selon l'Unlock (0..3). */
  hermesTurnCap: [1, 2, 3, 4],
  karmicPerMiss: 5,
  /** Chance que la pièce reçoive une arme du type de la compétence : 75 - Karmic/2 (%). */
  weaponMatchBase: 75,
  weaponMatchBonus: { slash: 0.25, pierce: 0.15, blunt: 0.15 },
  scytheBonus: 0.3,
  graceDmgPer: 0.02,
  graceDmgCap: 0.16,
  graceDmgFull: 0.2,
  s3UnlockDmg: 0.2,
  s3UnlockDmgCap: 0.6,
  markedS1ClashPower: 1,
  markedS1Dmg: 0.2,
  markedS2FinalPower: 1,
  markedS3Dmg: 0.2,
  markedFurioDmg: 0.1,
  furiosoTarget: 'single' as 'single' | 'all', // 'all' = volée "unfocused" officielle (très fort en 2v2)
  furiosoLastCoinCritDmg: 0.9,
  furiosoBurn: 5,
  furiosoBind: 3,
  furiosoFragile: 3,
  sizzlingUnbreakableDmg: 0.15,
  indulgenceHaste: 5,
};
const T = YISANG_TUNING;
const NAME = 'Yi Sang';

type WeaponId = 'hatchet' | 'stiletto' | 'bastard' | 'rapier' | 'hammer' | 'greatsword' | 'lance' | 'whip' | 'scythe';
interface Weapon { id: WeaponId; name: string; type: 'slash' | 'pierce' | 'blunt'; text: string; hit(c: Ctx): void }

const nextTurn = (c: Ctx, id: string, pot = 1) => c.target?.alive && c.addStatus(c.target, id, pot, 0, { next: true });
/** Effets configurables des 9 armes (version simplifiée de « Oracle Device [Caduceus] »). */
export const WEAPONS: Weapon[] = [
  { id: 'hatchet', name: 'Hachette', type: 'slash', text: 'Slash Fragility 1 (prochain tour)', hit: (c) => nextTurn(c, 'slash_fragility') },
  { id: 'stiletto', name: 'Stylet', type: 'pierce', text: 'Pierce Fragility 1 (prochain tour)', hit: (c) => nextTurn(c, 'pierce_fragility') },
  { id: 'bastard', name: 'Épée bâtarde', type: 'slash', text: 'Defense Level Down 1 (prochain tour)', hit: (c) => nextTurn(c, 'defense_level_down') },
  { id: 'rapier', name: 'Rapière', type: 'pierce', text: 'Fragile 1 (prochain tour)', hit: (c) => nextTurn(c, 'fragile') },
  { id: 'hammer', name: 'Marteau', type: 'blunt', text: 'Blunt Fragility 1 (prochain tour)', hit: (c) => nextTurn(c, 'blunt_fragility') },
  { id: 'greatsword', name: 'Espadon', type: 'slash', text: 'Damage Down 1 (prochain tour)', hit: (c) => nextTurn(c, 'damage_down') },
  { id: 'lance', name: 'Lance', type: 'pierce', text: 'Offense Level Down 1 (prochain tour)', hit: (c) => nextTurn(c, 'offense_level_down') },
  { id: 'whip', name: 'Fouet', type: 'blunt', text: 'Bind 1 (prochain tour)', hit: (c) => nextTurn(c, 'bind') },
  { id: 'scythe', name: 'Faux', type: 'slash', text: `+${T.scytheBonus * 100}% dégâts ; Critique garanti sur une pièce Unbreakable`, hit: () => undefined },
];

// ---------- statuts uniques ----------
const statuses: StatusDef[] = [
  { id: 'wound_casing_mask', name: 'Wound-casing Mask', kind: 'neutral', usesPotency: true, usesCount: false, maxPotency: 1,
    desc: "+2 Offense Level, -2 Defense Level. Premier Stagger : récupération en fin de tour et conversion en Sizzling Wound." },
  { id: 'sizzling_wound', name: 'Sizzling Wound', kind: 'buff', usesPotency: true, usesCount: false, maxPotency: 1,
    desc: "+3 Offense Level, -3 Defense Level, +15 % dégâts avec les pièces Unbreakable." },
  { id: 'prescript_target', name: "The Prescript's Target", kind: 'debuff', usesPotency: true, usesCount: false, oneTurn: true, maxPotency: 1,
    desc: "Cible du Prescript de ce tour : la frapper avec une compétence de base accorde plus de SP et de Grace." },
];

// ---------- aides ----------
const p = (c: Ctx, u: Unit, id: string) => c.potency(u, id);
const grace = (u: Unit) => u.res['grace'] ?? 0;
const hermes = (u: Unit) => u.res['hermes'] ?? 0;
const unlockOf = (u: Unit) => T.graceThresholds.filter((g) => grace(u) >= g).length;
const BASE_SLOTS = ['s1', 's2', 's3'];

function inflict(c: Ctx, id: 'sinking' | 'bleed' | 'burn', pot: number, cnt = 0): void {
  const t = c.target;
  if (!t || !t.alive) return;
  const fresh = c.count(t, id) === 0 && cnt === 0 && pot > 0 ? 1 : 0;
  c.addStatus(t, id, pot, cnt + fresh);
}
const poise = (c: Ctx, pot: number, cnt = 0) => c.addStatus(c.self, 'poise', pot, cnt);

function gainHermes(c: Ctx, n: number): void {
  const u = c.self;
  if (n <= 0 || hermes(u) >= T.hermesMax) return;
  const used = Number(u.flags['hermesTurn'] ?? 0);
  const cap = T.hermesTurnCap[unlockOf(u)];
  const amt = Math.min(n, cap - used, T.hermesMax - hermes(u));
  if (amt <= 0) return;
  u.flags['hermesTurn'] = used + amt;
  c.addRes(u, 'hermes', amt);
  if (hermes(u) >= T.hermesMax) u.flags['hermesFull'] = true;
}

/** Convertit `n` pièces en Unbreakable en partant de la dernière. */
function unbreakableFromEnd(sk: SkillRuntime, n: number): void {
  for (let i = 0; i < n && i < sk.coins.length; i++) sk.coins[sk.coins.length - 1 - i].unbreakable = true;
}

function coinPowerFromPoiseSinking(c: Ctx, sk: SkillRuntime): void {
  const t = c.target;
  if (!t) return;
  const v = Math.min(2, Math.floor((p(c, c.self, 'poise') + p(c, t, 'sinking')) / 6));
  if (v > 0) for (const k of sk.coins) k.power += v;
}

/** Attribue une arme au coin (selon le Karmic) et applique ses bonus de dégâts / critique avant le calcul des dégâts. */
function assignWeapon(c: Ctx, coin: CoinRuntime, forced?: WeaponId): void {
  const sk = c.sk;
  if (!sk) return;
  const u = c.self;
  let w: Weapon | undefined = forced ? WEAPONS.find((x) => x.id === forced) : undefined;
  if (!w) {
    const chance = Math.max(0, T.weaponMatchBase - (u.res['karmic'] ?? 0) / 2) / 100;
    const matching = WEAPONS.filter((x) => x.type === sk.def.damageType);
    w = c.rand() < chance ? matching[c.randInt(0, matching.length - 1)] : WEAPONS[c.randInt(0, WEAPONS.length - 1)];
  }
  sk.temp[`w${coin.index}`] = WEAPONS.indexOf(w);
  let bonus = 0;
  if (w.type === sk.def.damageType) bonus += T.weaponMatchBonus[w.type];
  if (w.id === 'scythe') {
    bonus += T.scytheBonus;
    if (coin.unbreakable) sk.temp['critNext'] = 1;
  }
  if (u.statuses['sizzling_wound'] && coin.unbreakable) bonus += T.sizzlingUnbreakableDmg;
  coin.dmgBonus += bonus;
  c.log(`Pièce ${coin.index + 1} : ${w.name}${bonus ? ` (+${Math.round(bonus * 100)}% dégâts)` : ''}.`, 'info', { uid: u.uid, weapon: w.id });
}

function weaponHit(c: Ctx): void {
  const sk = c.sk;
  const coin = c.coin;
  if (!sk || !coin) return;
  const idx = sk.temp[`w${coin.index}`];
  if (idx !== undefined) WEAPONS[idx]?.hit(c);
  // Procuration [Hermes] : touche avec une pièce Unbreakable d'une compétence de base.
  if (coin.unbreakable && BASE_SLOTS.includes(sk.def.slot) && sk.def.id !== 'yisang_furioso') gainHermes(c, 1);
}

/** Pièce de compétence de base : arme aléatoire + effets Head/Tails. */
function baseCoin(on: (c: Ctx) => void, text: string, extra: CoinDef = {}): CoinDef {
  const pre = (c: Ctx) => { if (c.coin) assignWeapon(c, c.coin); };
  return { ...extra, onHead: pre, onTails: pre, onHit: (c) => { weaponHit(c); on(c); }, headText: text };
}

const isMarked = (c: Ctx, sk: SkillRuntime) => BASE_SLOTS.includes(sk.def.slot) && !c.self.staggered;

/** Marque : +1 Hermes à l'usage (hors Furioso). */
function onMarkedUse(c: Ctx, sk: SkillRuntime): void {
  if (!isMarked(c, sk)) return;
  c.self.flags['markedUsed'] = true;
  if (sk.def.id !== 'yisang_furioso') gainHermes(c, 1);
}

// ---------- compétences ----------
const s1: SkillDef = {
  id: 'yisang_s1', name: '"Enwrap 330 times in Long Swaths of Frozen Blood"', slot: 's1', sin: 'gluttony', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'single',
  coins: [baseCoin((c) => { poise(c, 2); inflict(c, 'sinking', 2); }, 'Gagne 2 Poise ; inflige 2 Sinking')],
  description: "S1 officielle (2 Coins). Arme Blunt prioritaire (+15 %). Marquée : Clash Power +1 et +20 % dégâts.",
  conditionText: 'Coin Power +1 par 6 (Poise + Sinking cible), max 2. Convertit (Unlock − 1) pièces en Unbreakable.',
  onUse(c, sk) {
    coinPowerFromPoiseSinking(c, sk);
    unbreakableFromEnd(sk, Math.max(0, unlockOf(c.self) - 1));
    poise(c, 0, 2);
    if (isMarked(c, sk)) { sk.clashPower += T.markedS1ClashPower; sk.dmgBonus += T.markedS1Dmg; }
    onMarkedUse(c, sk);
  },
};
s1.coins.push(baseCoin(() => undefined, 'Aucun effet supplémentaire'));

const s2: SkillDef = {
  id: 'yisang_s2', name: '"Revel with Soundless Applause, Impale in Voiceless Sorrow"', slot: 's2', sin: 'pride', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [
    baseCoin((c) => inflict(c, 'sinking', 3), 'Inflige 3 Sinking'),
    baseCoin((c) => { poise(c, 0, 2); const t = c.target; if (t) c.addStatus(t, 'sinking', 0, 1); }, '+2 Poise Count ; +1 Sinking Count'),
    baseCoin(() => undefined, 'Aucun effet supplémentaire'),
  ],
  description: "S2 officielle (3 Coins). Arme Pierce prioritaire (+15 %). Marquée : Final Power +1.",
  conditionText: 'Convertit Unlock pièces en Unbreakable. Gagne 3 Poise.',
  onUse(c, sk) {
    coinPowerFromPoiseSinking(c, sk);
    unbreakableFromEnd(sk, unlockOf(c.self));
    poise(c, 3);
    if (isMarked(c, sk)) sk.finalPower += T.markedS2FinalPower;
    onMarkedUse(c, sk);
  },
};

const s3: SkillDef = {
  id: 'yisang_s3', name: '"Raise and Laugh the Blade, Cry the Waterfall Like the Scent of Fallen Leaves"', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [
    baseCoin((c) => poise(c, 3), 'Gagne 3 Poise'),
    baseCoin((c) => inflict(c, 'sinking', 3), 'Inflige 3 Sinking'),
    baseCoin((c) => {
      const t = c.target;
      if (t) c.addStatus(t, 'sinking', 0, 3);
    }, '+3 Sinking Count', { onCrit: (c) => poise(c, 0, 1) }),
    baseCoin(() => undefined, 'Aucun effet supplémentaire'),
  ],
  description: "S3 officielle (4 Coins). Arme Slash prioritaire (+25 %). Remplacée par Furioso-Replica à 9 Procuration [Hermes]. +20 % dégâts par Unlock sur la 3e pièce.",
  conditionText: 'Marquée : +20 % dégâts. Convertit (Unlock + 1) pièces en Unbreakable. Gagne 3 Poise Count + Poise = Unlock.',
  available: (u) => hermes(u) < T.hermesMax,
  onUse(c, sk) {
    coinPowerFromPoiseSinking(c, sk);
    const un = unlockOf(c.self);
    unbreakableFromEnd(sk, un + 1);
    poise(c, un, 3);
    sk.coins[2].dmgBonus += Math.min(T.s3UnlockDmgCap, T.s3UnlockDmg * un);
    if (isMarked(c, sk)) sk.dmgBonus += T.markedS3Dmg;
    onMarkedUse(c, sk);
  },
};

const furioso: SkillDef = {
  id: 'yisang_furioso', name: 'Furioso-Replica', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 3, target: T.furiosoTarget, replaces: 'yisang_s3', weight: 7, allAtOnce: true,
  coins: Array.from({ length: 9 }, (_, i): CoinDef => {
    const last = i === 8;
    const pre = (c: Ctx) => { if (c.coin) assignWeapon(c, c.coin, last ? 'scythe' : undefined); };
    return {
      unbreakable: true,
      onHead: pre,
      onTails: pre,
      onHit: (c) => {
        weaponHit(c);
        const t = c.target;
        if (t && p(c, t, 'sinking') < 6 + i) inflict(c, 'sinking', 1);
        else poise(c, 1);
        const sk = c.sk;
        if (sk) sk.temp['used'] = (sk.temp['used'] ?? 0) + 1;
      },
      headText: last ? 'Faux FIXE, critique garanti (+90 % dégâts)' : 'Arme aléatoire ; 1 Sinking ou 1 Poise',
      dmgBonus: last ? T.furiosoLastCoinCritDmg : 0,
    };
  }),
  description: "S3-2 officielle : 9 Coins Unbreakable (la dernière est une Faux garantie en critique). Disponible à 9 Procuration [Hermes]. Après l'attaque : 5 Burn, 3 Bind et 3 Fragile (prochain tour) sur les cibles touchées. Consomme tout le Hermes.",
  conditionText: 'Disponible uniquement à Procuration [Hermes] = 9. Clash Power +3 ; gagne 3 Poise et 3 Poise Count.',
  available: (u) => hermes(u) >= T.hermesMax,
  onUse(c, sk) {
    sk.clashPower += 3;
    poise(c, 3, 3);
    const t = c.target;
    if (t) sk.finalPower += Math.min(2, Math.floor((p(c, c.self, 'poise') + p(c, t, 'sinking')) / 6));
    if (isMarked(c, sk)) sk.dmgBonus += T.markedFurioDmg;
    c.self.flags['markedUsed'] = true;
    c.self.flags['furiosoUsed'] = true;
  },
  afterAttack(c, sk) {
    const u = c.self;
    const t = c.target;
    if (sk.temp['after']) return;
    sk.temp['after'] = 1;
    if (t && t.alive) {
      inflict(c, 'burn', T.furiosoBurn);
      c.addStatus(t, 'bind', T.furiosoBind, 0, { next: true });
      c.addStatus(t, 'fragile', T.furiosoFragile, 0, { next: true });
    }
    // Hermes restant : consommé, mais les pièces Unbreakable non jouées (cible morte) en rendent la moitié au prochain tour.
    const remaining = Math.max(0, sk.coins.length - Number(sk.temp['used'] ?? 0));
    c.setRes(u, 'hermes', 0);
    u.flags['hermesNext'] = Math.floor(remaining / 2);
  },
};

const whim: SkillDef = {
  id: 'yisang_evade', name: 'By Unpredictable Whim', slot: 'def', sin: 'gloom', kind: 'evade', damageType: 'slash',
  basePower: 4, coinPower: 10, target: 'self',
  coins: [{ headText: 'Esquive' }],
  description: "Esquive officielle. +2 Poise Count ; +2 Poise à l'esquive (2×/tour). Utilisée une fois par combat sous Unlock II : passe directement à Unlock II (Grace ≥ 6), au prix de 5 Karmic par Grace gagnée.",
  conditionText: 'Coin Power +2 à Unlock III.',
  onUse(c, sk) {
    if (unlockOf(c.self) >= 3) sk.coins[0].power += 2;
    poise(c, 0, 2);
    c.self.flags['whimUsed'] = true;
  },
  onClashWin(c) {
    const u = c.self;
    const n = Number(u.flags['whimPoise'] ?? 0);
    if (n < 2) {
      u.flags['whimPoise'] = n + 1;
      poise(c, 2);
    }
  },
};

export const yisang: CharacterDef = {
  id: 'yisang', name: 'Yi Sang', title: 'The House of Spiders: The Index Nursefather', franchise: 'Limbus Company', color: '#8a8d94',
  source: 'https://www.prydwen.gg/limbus-company/identities/the-house-of-spiders-the-index-nursefather-yi-sang', official: true,
  description: "Identité Poise/Sinking. Il suit le Prescript (frapper la cible désignée avec une compétence marquée) pour accumuler Grace et débloquer des Unbreakable Coins, qui chargent Procuration [Hermes]. À 9 : Furioso-Replica, une rafale de 9 Coins.",
  hp: T.hp, speed: [3, 8], defense: 62, offense: 62, staggerThresholds: [50],
  res: { ...T.res },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s2, s3, furioso, whim],
  resources: [
    { key: 'grace', label: 'Grace of the Prescript', max: T.graceMax, initial: 0, color: '#c9b6ff', desc: '3 / 6 / 9 Grace = Unlock I / II / III.' },
    { key: 'hermes', label: 'Procuration [Hermes]', max: T.hermesMax, initial: 0, color: '#ffd27a', desc: '9 = Furioso-Replica disponible.' },
    { key: 'karmic', label: 'Karmic Consequence', max: 100, initial: 0, color: '#8a2f4a', desc: 'Réduit la chance que les armes correspondent au type de la compétence.' },
  ],
  statuses,
  passives: [
    { id: 'prescript', icon: 'yisang_prescript.webp', name: 'Prescript Delivered on a Device', description: "Chaque tour, un ennemi devient « Prescript's Target ». Utiliser une compétence de base marquée exécute le Prescript ; sur la cible : +8 SP, +3 Grace (sinon +4 SP, +1 Grace). Ne pas l'exécuter : +5 Karmic." },
    { id: 'unlock', icon: 'yisang_unlock.webp', name: "The Oracle's Proxy / Unlock", description: 'Grace 3/6/9 = Unlock I/II/III : plus de pièces Unbreakable, plafond de Hermes par tour, Defense Level +3 à Unlock III.' },
    { id: 'nursefather', icon: 'yisang_nursefather.webp', name: 'The Index Nursefather', description: 'Débute avec Wound-casing Mask (+2 Offense, −2 Defense). Premier Stagger : récupération immédiate en fin de tour et conversion en Sizzling Wound (+3/−3, +15 % Unbreakable).' },
    { id: 'caduceus', icon: 'yisang_caduceus.webp', name: 'Oracle Device [Caduceus]', description: "Chaque pièce reçoit une arme aléatoire (9 armes, effets configurables). Chance d'arme du type de la compétence = 75 − Karmic/2 %." },
    { id: 'imitation', icon: 'yisang_imitation.webp', name: 'Imitation of a Life', description: "+2 % dégâts par Grace (max 16 %) ; +20 % à 9 Grace. Pièces Unbreakable touchées : +1 Hermes (plafonné par l'Unlock)." },
  ],
  notes: [
    "Adaptation PvP : toutes les compétences de base comptent comme « marquées » (une seule compétence par unité et par tour).",
    "Le Prescript est simplifié : « exécuter » = utiliser une compétence de base ; bonus si la cible est la Prescript's Target.",
    "Furioso-Replica est mono-cible par défaut (RODION_TUNING.furiosoTarget='single' → YISANG_TUNING.furiosoTarget) ; la conversion Coin Power → Final Power est omise.",
    "Les effets d'armes sont une version simplifiée (débuffs « prochain tour »), configurables dans WEAPONS.",
  ],
  hooks: {
    onBattleStart(c) {
      c.addStatus(c.self, 'wound_casing_mask', 1);
    },
    onTurnStart(c) {
      const u = c.self;
      u.flags['hermesTurn'] = 0;
      u.flags['markedUsed'] = false;
      u.flags['hermesFull'] = false;
      u.flags['whimPoise'] = 0;
      u.flags['prescriptHit'] = false;
      u.flags['whimUsed'] = false;
      const carry = Number(u.flags['hermesNext'] ?? 0);
      if (carry > 0) { u.flags['hermesNext'] = 0; c.addRes(u, 'hermes', carry); }
      const un = unlockOf(u);
      if (u.statuses['sizzling_wound']) { c.addStatus(u, 'offense_level_up', 3); c.addStatus(u, 'defense_level_down', 3); }
      else if (u.statuses['wound_casing_mask']) { c.addStatus(u, 'offense_level_up', 2); c.addStatus(u, 'defense_level_down', 2); }
      if (un >= 3) c.addStatus(u, 'defense_level_up', 3);
      if (u.statuses['sizzling_wound'] && hermes(u) >= T.hermesMax) c.addStatus(u, 'haste', T.indulgenceHaste);
      if (!u.staggered) {
        const foes = c.enemiesOf(u);
        if (foes.length) {
          const tgt = foes[c.randInt(0, foes.length - 1)];
          u.flags['prescriptTarget'] = tgt.uid;
          c.addStatus(tgt, 'prescript_target', 1);
          c.log(`Prescript : ${c.def(tgt).name} est la cible de ${NAME}.`, 'info', { uid: tgt.uid, prescript: 'deliver', from: u.uid });
        }
      } else u.flags['prescriptTarget'] = '';
    },
    onSkillUsed(c, sk) {
      if (c.target && sk.def.kind === 'attack' && c.target.uid === c.self.flags['prescriptTarget'] && BASE_SLOTS.includes(sk.def.slot)) {
        if (!c.self.flags['prescriptHit']) c.log(`${NAME} exécute le Prescript sur ${c.def(c.target).name} !`, 'info', { uid: c.self.uid, prescript: 'hit', target: c.target.uid });
        c.self.flags['prescriptHit'] = true;
      }
    },
    onStagger(c) {
      if (c.self.statuses['wound_casing_mask']) c.self.flags['recoverNow'] = true;
    },
    damageDealtMod(c, _victim, sk) {
      if (!BASE_SLOTS.includes(sk.def.slot)) return 0;
      const g = grace(c.self);
      return g >= T.graceMax ? T.graceDmgFull : Math.min(T.graceDmgCap, T.graceDmgPer * g);
    },
    onTurnEnd(c) {
      const u = c.self;
      const before = grace(u);
      const un = unlockOf(u);
      const executed = !!u.flags['markedUsed'];
      let gained = 0;
      if (executed) {
        if (un < 2) {
          if (u.flags['prescriptHit']) { c.changeSp(u, 8, 'Prescript'); gained = 3; }
          else { c.changeSp(u, 4, 'Prescript'); gained = 1; }
        } else {
          c.changeSp(u, 4, 'Prescript');
          if (u.flags['hermesFull']) { c.changeSp(u, 8, 'Hermes 9'); gained = 3; }
        }
      } else if (un < 3 && u.statuses && !u.staggered) {
        c.addRes(u, 'karmic', T.karmicPerMiss);
      }
      if (gained) c.addRes(u, 'grace', gained);
      // Esquive jouée : saut direct à Unlock II (1×/rencontre).
      if (u.flags['whimUsed'] && !u.flags['whimDone'] && grace(u) < 6) {
        u.flags['whimDone'] = true;
        const add = 6 - grace(u);
        c.addRes(u, 'grace', add);
        c.addRes(u, 'karmic', 5 * add);
      }
      if (grace(u) > before) {
        const nu = unlockOf(u);
        c.log(`Grace of the Prescript : ${grace(u)}${nu > un ? ` — UNLOCK ${['', 'I', 'II', 'III'][nu]} !` : ''}`, nu > un ? 'transform' : 'info', { uid: u.uid, grace: grace(u) });
      }
      // Wound-casing Mask -> Sizzling Wound
      const convert = u.flags['furiosoUsed'] || (u.flags['recoverNow'] && u.staggered);
      if (convert && u.statuses['wound_casing_mask']) {
        c.clearStatus(u, 'wound_casing_mask');
        c.addStatus(u, 'sizzling_wound', 1);
        c.log(`${NAME} : Wound-casing Mask devient SIZZLING WOUND.`, 'transform', { uid: u.uid });
      }
      u.flags['furiosoUsed'] = false;
      if (u.flags['recoverNow'] && u.staggered) {
        u.flags['recoverNow'] = false;
        u.staggered = false;
        u.staggerLeft = 0;
        c.log(`${NAME} récupère immédiatement du Stagger (une fois par combat).`, 'stagger', { uid: u.uid, recover: true });
      }
    },
  },
};
