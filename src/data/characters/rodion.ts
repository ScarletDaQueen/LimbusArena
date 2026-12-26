import type { CharacterDef, CoinDef, Ctx, SkillDef, SkillRuntime, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  RODION — The House of Spiders: The Thumb Nursefather
//  Source : fiche Prydwen (kit officiel). Seules les valeurs numériques sont adaptées au PvP.
//  Mécaniques : Eye of Precognition / Overheat, Acceleration Round, Burn + Tremor (Tremor Burst,
//  Scorch), Disposal (S3-2), Game Target, Precognition (esquive + contre gratuit).
// =====================================================================
export const RODION_TUNING = {
  hp: 240,
  eyeMax: 30,
  eyeLossPerTurnCap: 10,
  overheatEyeRegen: 10,
  ammoMax: 5,
  // Accelerating Future (gagné à chaque clash tant que l'Eye est actif)
  afMax: 5,
  afClashPerStack: 1,
  afClashCap: 2,
  afDmgPerStack: 0.03,
  afDmgCap: 0.15,
  // La Spada di Palermo
  s3DmgWithAmmo: 0.25,
  burnDmgPer2: 0.01,
  burnDmgCap: 0.15,
  shieldBurnDmgPer2: 0.03,
  shieldBurnDmgCap: 0.45,
  gameTargetDmg: 0.15,
  disgraceDmg: 0.15,
  // Résistances officielles (Slash Ineffective / Pierce Normal / Blunt Fatal)
  res: { slash: 0.25, pierce: 1, blunt: 2 } as const,
};

const T = RODION_TUNING;
const NAME = 'Rodion';

// ---------- statuts uniques ----------
const statuses: StatusDef[] = [
  {
    id: 'acceleration_round', name: 'Acceleration Round', kind: 'neutral', usesPotency: true, usesCount: false, maxPotency: T.ammoMax,
    desc: 'Munitions uniques. Dépensées par les pièces de S2/S3/Disposal : +2 Poise (Potency et Count) par munition. Fuck Off! et le Reload les rechargent.',
  },
  {
    id: 'accelerating_future', name: 'Accelerating Future', kind: 'buff', usesPotency: true, usesCount: false, maxPotency: T.afMax,
    desc: "Gagné à chaque Clash tant que l'Eye est actif : +Clash Power (max 2), +3 % dégâts par stack (max 15 %), Coin Power +1 des compétences de base à 5 stacks.",
  },
  {
    id: 'game_target', name: 'Game Target', kind: 'debuff', usesPotency: true, usesCount: false, oneTurn: true, maxPotency: 1,
    desc: "Marque de Disposal : la cible subit +15 % de dégâts de Rodion et Disposal gagne +1 Coin Power contre elle.",
  },
  {
    id: 'shin_disgrace', name: 'Shin (心) - Disgrace', kind: 'buff', usesPotency: true, usesCount: false, oneTurn: true, maxPotency: 1,
    desc: "Gagné si l'Eye tombe à 0 ou si Rodion est Staggered : +1 Haste, +1 Burn/Tremor infligé, +15 % de dégâts.",
  },
];

// ---------- aides ----------
const p = (c: Ctx, u: Unit, id: string) => c.potency(u, id);
const eyeOf = (u: Unit) => u.res['eye'] ?? 0;
const overheat = (u: Unit) => !!u.flags['overheat'];
const ammoOf = (c: Ctx) => p(c, c.self, 'acceleration_round');

/** Inflige `pot` de Burn/Tremor sur la cible (Count minimal 1 si le statut n'existe pas) + `cnt` de Count. */
function inflict(c: Ctx, id: 'burn' | 'tremor', pot: number, cnt = 0): void {
  const t = c.target;
  if (!t || !t.alive) return;
  const disgrace = pot > 0 && p(c, c.self, 'shin_disgrace') > 0 ? 1 : 0;
  const fresh = c.count(t, id) === 0 && cnt === 0 && pot > 0 ? 1 : 0;
  c.addStatus(t, id, pot + disgrace, cnt + fresh);
}
const countUp = (c: Ctx, id: 'burn' | 'tremor', n: number) => inflict(c, id, 0, n);

function burst(c: Ctx): void {
  const t = c.target;
  if (!t || !t.alive) return;
  c.triggerTremorBurst(t);
  c.removeStatus(t, 'tremor', 0, 1);
}
/** Marque la prochaine rafale de Tremor Burst comme « Scorch » (convertit du Burn en dégâts fixes). */
function scorch(c: Ctx): void {
  if (c.target?.alive) c.setFlag(c.target, 'scorch', true);
}

function loseEye(c: Ctx, n: number): number {
  const u = c.self;
  if (overheat(u)) return 0;
  const used = Number(u.flags['eyeLost'] ?? 0);
  const amt = Math.min(n, T.eyeLossPerTurnCap - used, eyeOf(u));
  if (amt <= 0) return 0;
  u.flags['eyeLost'] = used + amt;
  c.addRes(u, 'eye', -amt);
  c.log(`${NAME} perd ${amt} Eye of Precognition (${eyeOf(u)}/${T.eyeMax}).`, 'info', { uid: u.uid });
  if (eyeOf(u) <= 0) {
    u.flags['eyeZero'] = true;
    u.flags['disgrace'] = true;
  }
  return amt;
}

/** Dépense jusqu'à n Acceleration Round. +2 Poise (Potency et Count) par munition. Renvoie le nombre dépensé. */
function spendAR(c: Ctx, n = 1): number {
  let spent = 0;
  for (let i = 0; i < n && ammoOf(c) > 0; i++) {
    c.removeStatus(c.self, 'acceleration_round', 1, 0);
    c.addStatus(c.self, 'poise', 2, 2);
    spent++;
  }
  if (c.sk) c.sk.temp['spent'] = (c.sk.temp['spent'] ?? 0) + spent;
  return spent;
}
const reloadAR = (c: Ctx) => c.addStatus(c.self, 'acceleration_round', T.ammoMax, 0, { set: true });

/** « Coin Power +1 pour 6 (Burn+Tremor) sur la cible (max 2) ». */
function coinPowerFromAilments(c: Ctx, sk: SkillRuntime, per = 6, max = 2): void {
  const t = c.target;
  if (!t) return;
  const v = Math.min(max, Math.floor((p(c, t, 'burn') + p(c, t, 'tremor')) / per));
  if (v > 0) for (const k of sk.coins) k.power += v;
}
function finalPowerFromAilments(c: Ctx, sk: SkillRuntime, per: number, max: number): void {
  const t = c.target;
  if (!t) return;
  sk.finalPower += Math.min(max, Math.floor((p(c, t, 'burn') + p(c, t, 'tremor')) / per));
}
const poiseFinalPower = (c: Ctx, sk: SkillRuntime) => {
  if (p(c, c.self, 'poise') >= 6) sk.finalPower += 1;
};
/** [Clash Win] Perd (pièces restantes) Eye ; +5 % dégâts par stack perdu (max `cap`). */
function eyeClashWin(c: Ctx, sk: SkillRuntime, cap: number): void {
  const want = sk.coins.length;
  const lost = loseEye(c, want);
  if (lost > 0) sk.dmgBonus += Math.min(cap, 0.05 * lost);
}

const coin = (extra: CoinDef = {}): CoinDef => extra;

// ---------- compétences ----------
const s1: SkillDef = {
  id: 'rodion_s1', name: 'Colpi di Taglio', slot: 's1', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 4, target: 'single',
  coins: [
    coin({ onHit: (c) => { inflict(c, 'burn', 1); inflict(c, 'tremor', 1); }, headText: '1 Burn, 1 Tremor' }),
    coin({ onHit: (c) => { countUp(c, 'burn', 1); countUp(c, 'tremor', 1); }, headText: '+1 Burn Count, +1 Tremor Count' }),
  ],
  description: "S1 officielle. 2 Coins qui installent Burn et Tremor. Clash gagné : perd (pièces restantes) Eye pour +5 % dégâts par stack (max 10 %).",
  conditionText: 'Poise ≥ 6 : Final Power +1. Coin Power +1 par 6 (Burn+Tremor) sur la cible (max 2).',
  onUse(c, sk) { poiseFinalPower(c, sk); coinPowerFromAilments(c, sk); },
  onClashWin(c, sk) { eyeClashWin(c, sk, 0.1); },
};

/** S1-2 : suite gratuite de Precognition (jamais choisissable). */
const s1b: SkillDef = {
  id: 'rodion_s1_2', name: 'Sezionatura di Coniglio', slot: 'hidden', sin: 'lust', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', unclashable: true,
  coins: [
    coin({ onHit: (c) => { countUp(c, 'burn', 1); countUp(c, 'tremor', 2); }, headText: '+1 Burn Count, +2 Tremor Count' }),
    coin({ onHit: (c) => burst(c), headText: 'Tremor Burst puis Tremor Count -1' }),
  ],
  description: "Contre gratuit et Unclashable déclenché par Precognition quand toutes les pièces d'une attaque sont esquivées (1×/tour).",
  conditionText: 'Non sélectionnable : uniquement via Precognition.',
  available: () => false,
  onUse(c, sk) {
    poiseFinalPower(c, sk);
    const t = c.target;
    if (t) sk.base += Math.min(2, Math.floor((p(c, t, 'burn') + p(c, t, 'tremor')) / 4));
  },
};

const s2: SkillDef = {
  id: 'rodion_s2', name: "I'll Gladly Blast a Hole Through Ya", slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single',
  coins: [
    coin({ onHit: (c) => { spendAR(c); inflict(c, 'burn', 2); inflict(c, 'tremor', 2); }, headText: 'Dépense 1 AR : 2 Burn, 2 Tremor' }),
    coin({ onHit: (c) => { spendAR(c); inflict(c, 'tremor', 1, 1); burst(c); }, headText: 'Dépense 1 AR : 1 Tremor +1 Count, Tremor Burst' }),
    coin({}),
  ],
  description: "S2 officielle (3 Coins). Dépense des Acceleration Round. Remplacée par Sezionatura di Cervo quand Rodion n'a plus de munitions.",
  conditionText: 'Disponible tant que Rodion possède ≥ 1 Acceleration Round.',
  available: (u) => (u.statuses['acceleration_round']?.potency ?? 0) > 0,
  onUse(c, sk) { poiseFinalPower(c, sk); coinPowerFromAilments(c, sk); },
  onClashWin(c, sk) { eyeClashWin(c, sk, 0.15); },
};

const s2b: SkillDef = {
  id: 'rodion_s2_2', name: 'Sezionatura di Cervo', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', replaces: 'rodion_s2',
  coins: [
    coin({ onHit: (c) => { c.addStatus(c.self, 'poise', 5, 0); inflict(c, 'burn', 2); }, headText: '+5 Poise, 2 Burn' }),
    coin({ onHit: (c) => { inflict(c, 'tremor', 2, 2); scorch(c); }, headText: '2 Tremor +2 Count, Tremor - Scorch' }),
    coin({ onHit: (c) => { burst(c); if (c.target && p(c, c.target, 'tremor') >= 10) burst(c); }, headText: 'Tremor Burst (2× si Tremor ≥ 10)' }),
  ],
  description: "S2-2 officielle : version sans munitions. En Overheat : Final Power +2 et toutes les pièces deviennent Unbreakable.",
  conditionText: 'Remplace S2 quand Rodion a 0 Acceleration Round.',
  available: (u) => (u.statuses['acceleration_round']?.potency ?? 0) === 0,
  onUse(c, sk) {
    if (overheat(c.self)) {
      sk.finalPower += 2;
      for (const k of sk.coins) k.unbreakable = true;
    }
    c.addStatus(c.self, 'poise', 0, 4);
    coinPowerFromAilments(c, sk);
  },
  onClashWin(c, sk) { eyeClashWin(c, sk, 0.15); },
};

const s3: SkillDef = {
  id: 'rodion_s3', name: 'Sezionatura di Elefante', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 3, target: 'single',
  coins: [
    coin({ onHit: (c) => { spendAR(c); inflict(c, 'burn', 2); inflict(c, 'tremor', 2); }, headText: 'Dépense 1 AR : 2 Burn, 2 Tremor' }),
    coin({ onHit: (c) => { spendAR(c); countUp(c, 'burn', 2); countUp(c, 'tremor', 2); }, headText: 'Dépense 1 AR : +2 Burn Count, +2 Tremor Count' }),
    coin({ onHit: (c) => { spendAR(c); scorch(c); }, headText: 'Dépense 1 AR : Tremor - Scorch' }),
    coin({
      onHit: (c) => {
        burst(c);
        const extra = Math.min(2, c.sk?.temp['spent'] ?? 0);
        for (let i = 0; i < extra; i++) burst(c);
      },
      headText: 'Tremor Burst (+1 par AR dépensé, max 2)',
    }),
  ],
  description: "S3 officielle (4 Coins). Avant l'attaque, perd jusqu'à 10 Eye. Dépense des munitions pour de multiples Tremor Burst.",
  conditionText: "À utiliser avec des Acceleration Round : +25 % dégâts et Coin Power +1 si ≥ 1 AR (La Spada di Palermo).",
  onUse(c, sk) {
    poiseFinalPower(c, sk);
    coinPowerFromAilments(c, sk);
    if (ammoOf(c) >= 1) {
      sk.dmgBonus += T.s3DmgWithAmmo;
      for (const k of sk.coins) k.power += 1;
    }
  },
  onClashWin(c, sk) { eyeClashWin(c, sk, 0.15); },
  beforeAttack(c) { loseEye(c, 10); },
};

const disposal: SkillDef = {
  id: 'rodion_disposal', name: 'Disposal', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 3, target: 'single', replaces: 'rodion_s3',
  coins: [
    coin({ unbreakable: true, onHit: (c) => { inflict(c, 'burn', 2); inflict(c, 'tremor', 2); }, headText: '2 Burn, 2 Tremor' }),
    coin({ unbreakable: true, onHit: (c) => { inflict(c, 'burn', 2); inflict(c, 'tremor', 2); }, headText: '2 Burn, 2 Tremor' }),
    coin({ unbreakable: true, onHit: (c) => { countUp(c, 'burn', 3); countUp(c, 'tremor', 3); }, headText: '+3 Burn Count, +3 Tremor Count' }),
    coin({ unbreakable: true, onHit: (c) => scorch(c), headText: 'Tremor - Scorch' }),
    coin({
      unbreakable: true,
      onHit: (c) => {
        const n = Math.min(5, c.sk?.temp['commit'] ?? 0);
        const spent = spendAR(c, n);
        burst(c);
        for (let i = 0; i < Math.min(3, spent); i++) burst(c);
      },
      headText: "Dépense jusqu'à 5 AR : +10 % dégâts par AR ; Tremor Burst (+1 par AR dépensé, max 3)",
    }),
  ],
  description: "S3-2 officielle : 5 Coins Unbreakable. Disponible après un Overheat. +50 % dégâts si la cible a ≤ 50 % PV. Tuer la Game Target donne un Reload et une nouvelle Disposal.",
  conditionText: 'Remplace S3 pendant le tour qui suit le passage en Overheat (ou après un kill sur la Game Target).',
  available: (u) => Number(u.flags['disposal'] ?? 0) > 0,
  onUse(c, sk) {
    const u = c.self;
    const t = c.target;
    u.flags['disposal'] = 0;
    if (t) {
      if (t.hp / t.maxHp <= 0.5) sk.dmgBonus += 0.5;
      if (t.statuses['game_target']) for (const k of sk.coins) k.power += 1;
      sk.finalPower += Math.min(5, Math.floor((p(c, t, 'burn') + p(c, t, 'tremor')) / 4));
    }
    if (ammoOf(c) >= 1) for (const k of sk.coins) k.power += 1;
    const n = Math.min(5, ammoOf(c));
    sk.temp['commit'] = n;
    sk.coins[4].dmgBonus += Math.min(0.5, 0.1 * n);
  },
  onClashWin(c, sk) { eyeClashWin(c, sk, 0.15); },
  onKill(c) {
    const t = c.target;
    if (t?.statuses['game_target'] && c.self.flags['killReload'] !== c.state.turn) {
      c.self.flags['killReload'] = c.state.turn;
      c.self.flags['disposal'] = 1;
      reloadAR(c);
      c.log(`${NAME} tue la Game Target : Reload et une nouvelle Disposal au prochain tour !`, 'info', { uid: c.self.uid });
    }
  },
};

const fuckOff: SkillDef = {
  id: 'rodion_fuckoff', name: 'Fuck Off!', slot: 'def', sin: 'pride', kind: 'attack', damageType: 'slash',
  basePower: 3, coinPower: 4, target: 'single',
  coins: [
    coin({ onHit: (c) => { inflict(c, 'burn', 1); inflict(c, 'tremor', 1); }, headText: '1 Burn, 1 Tremor' }),
    coin({ onHit: (c) => { inflict(c, 'burn', 1); inflict(c, 'tremor', 1); }, headText: '1 Burn, 1 Tremor' }),
  ],
  description: "Compétence défensive officielle : un Reload « lite ». Perd 4 Eye ; en fin de tour, remet les Acceleration Round à 5 s'il en reste moins.",
  conditionText: 'Sert à préparer un tour S3 / Disposal.',
  onUse(c, sk) {
    finalPowerFromAilments(c, sk, 4, 2);
    loseEye(c, 4);
    c.setFlag(c.self, 'fuckOff', true);
  },
};

const precognition: SkillDef = {
  id: 'rodion_precog', name: 'Precognition', slot: 'def', sin: 'gloom', kind: 'evade', dodge: true, damageType: 'slash',
  basePower: 3, coinPower: 7, target: 'self',
  coins: [{ headText: 'Esquive', onHit: () => undefined }],
  description: "Esquive automatique (passif de l'Eye of Precognition). Sa pièce est relancée contre chaque pièce adverse : si elle fait mieux, la pièce est effacée (même Unbreakable) sans casser l'esquive ; sinon l'esquive est brisée. Si elle esquive TOUTES les pièces d'une attaque, Rodion contre gratuitement avec Sezionatura di Coniglio (1×/tour). +3 Poise Count, +2 Poise et +3 SP à l'esquive (2×/tour). Inactive en Overheat.",
  conditionText: "Coin Power +1 par 2 Eye (max 4) ; Base Power +1 par 2 Eye au-delà de 10 (max 4).",
  available: () => false, // automatique (passif de l'Eye) : plus choisie par le joueur
  onUse(c, sk) {
    const e = eyeOf(c.self);
    sk.coins[0].power += Math.min(4, Math.floor(e / 2));
    sk.base += Math.min(4, Math.floor(Math.max(0, e - 10) / 2));
    if (!c.self.flags['precogPoiseCount']) {
      c.self.flags['precogPoiseCount'] = true;
      c.addStatus(c.self, 'poise', 0, 3);
    }
    loseEye(c, 2);
  },
  onClashWin(c) {
    const u = c.self;
    const n = Number(u.flags['evadeN'] ?? 0);
    if (n < 2) {
      u.flags['evadeN'] = n + 1;
      c.addStatus(u, 'poise', 2, 0);
      c.changeSp(u, 3, 'Esquive');
    }
    if (!u.flags['counterUsed'] && c.target?.alive) {
      u.flags['counterUsed'] = true;
      c.log(`${NAME} esquive tout : contre gratuit !`, 'info', { uid: u.uid });
      c.useFree(u, 'rodion_s1_2', c.target);
    }
  },
  onClashLose(c) { loseEye(c, 3); },
};

export const rodion: CharacterDef = {
  id: 'rodion', name: 'Rodion', title: 'The House of Spiders: The Thumb Nursefather', franchise: 'Limbus Company', color: '#e6c229',
  source: 'https://www.prydwen.gg/limbus-company/identities/the-house-of-spiders-the-thumb-nursefather-rodion', official: true,
  description: "Identité Tremor/Burn. Elle alterne entre Eye of Precognition (esquive offensive et clash puissant) et Overheat (plus de dégâts, plus fragile), consomme des Acceleration Round pour multiplier les Tremor Burst et lance Disposal, une rafale de 5 Coins Unbreakable.",
  hp: T.hp, speed: [4, 7], defense: 60, offense: 62, staggerThresholds: [50],
  res: { ...T.res },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills: [s1, s1b, s2, s2b, s3, disposal, fuckOff, precognition],
  resources: [
    { key: 'eye', label: 'Eye of Precognition', max: T.eyeMax, initial: T.eyeMax, color: '#e0b43a', desc: "30 au départ. À 0 : Overheat (+3 Offense, -3 Defense, plus de Precognition), +10/tour jusqu'à 30." },
  ],
  statuses,
  passives: [
    { id: 'eye', icon: 'rodion_eye.webp', name: 'The Eye of Precognition', description: "Eye à 30. -1 par Clash, -2 par Precognition. À 0 : Overheat ; Reload (1×/rencontre) et Disposal au tour suivant ; Shin - Disgrace. Gagne Accelerating Future à chaque Clash. Premier Stagger : récupération en fin de tour." },
    { id: 'shame', icon: 'rodion_shame.webp', name: 'The Shame of Famiglia Bognatelli', description: "+2 Poise et +2 Poise Count par Acceleration Round dépensé. L'attaque n'est pas annulée quand les munitions sont épuisées. Inflige Game Target (dernier ennemi attaqué, sinon le plus faible) quand Disposal est prête." },
    { id: 'spada', icon: 'rodion_spada.webp', name: 'La Spada di Palermo', description: "≥ 1 AR : S3 gagne Coin Power +1 et +25 % dégâts. Compétences de base +1 % dégâts par 2 Burn sur la cible (max 15 %) ; contre un Shield : +3 % par 2 Burn (max 45 %)." },
  ],
  notes: [
    'Precognition se déclenche automatiquement (Eye actif, hors Overheat) quand Rodion est attaqué, même en cas de clash avec une attaque choisie.',
    "Accelerating Future est appliqué à la compétence suivante (les stacks gagnés pendant le Clash comptent au tour d'après).",
    "Les passifs dépendant d'alliés (Heathcliff, Ryoshu) sont omis (2 contre 2 sans ces identités).",
  ],
  hooks: {
    // The Eye of Precognition : esquive automatique tant que l'Eye est actif (pas en Overheat)
    autoEvade: (_s, u) => (!overheat(u) && eyeOf(u) > 0 ? 'rodion_precog' : undefined),
    onBattleStart(c) { reloadAR(c); },
    onTurnStart(c) {
      const u = c.self;
      u.flags['eyeLost'] = 0;
      u.flags['evadeN'] = 0;
      u.flags['counterUsed'] = false;
      u.flags['precogPoiseCount'] = false;
      u.flags['fuckOff'] = false;
      if (overheat(u)) {
        c.addRes(u, 'eye', T.overheatEyeRegen);
        if (eyeOf(u) >= T.eyeMax) {
          u.flags['overheat'] = false;
          c.log(`${NAME} retrouve son Eye of Precognition !`, 'transform', { uid: u.uid, overheat: false });
        } else {
          c.addStatus(u, 'offense_level_up', 3);
          c.addStatus(u, 'defense_level_down', 3);
        }
      }
      if (p(c, u, 'shin_disgrace') > 0) c.addStatus(u, 'haste', 1);
      if (Number(u.flags['disposal'] ?? 0) > 0) {
        const last = typeof u.flags['lastTarget'] === 'string' ? c.state.units.find((x) => x.uid === u.flags['lastTarget']) : undefined;
        const foes = c.enemiesOf(u);
        const tgt = last && last.alive ? last : [...foes].sort((a, b) => a.hp - b.hp)[0];
        if (tgt) c.addStatus(tgt, 'game_target', 1);
      }
    },
    onSkillUsed(c, sk) {
      const u = c.self;
      if (c.target) u.flags['lastTarget'] = c.target.uid;
      if (overheat(u) || !['s1', 's2', 's3'].includes(sk.def.slot)) return;
      const af = p(c, u, 'accelerating_future');
      if (af > 0) {
        sk.clashPower += Math.min(T.afClashCap, af * T.afClashPerStack);
        sk.dmgBonus += Math.min(T.afDmgCap, af * T.afDmgPerStack);
        if (af >= T.afMax) for (const k of sk.coins) k.power += 1;
      }
    },
    onClashResult(c) {
      const u = c.self;
      if (overheat(u)) return;
      c.addStatus(u, 'accelerating_future', 1, 0, { capPotency: T.afMax });
      loseEye(c, 1);
    },
    onStagger(c) {
      const u = c.self;
      c.setFlag(u, 'disgrace', true);
      if (!u.flags['unstaggerUsed']) {
        u.flags['unstaggerUsed'] = true;
        u.flags['recoverNow'] = true;
      }
    },
    damageDealtMod(c, victim, sk) {
      let m = 0;
      if (victim.statuses['game_target']) m += T.gameTargetDmg;
      if (p(c, c.self, 'shin_disgrace') > 0) m += T.disgraceDmg;
      if (['s1', 's2', 's3'].includes(sk.def.slot)) {
        const half = Math.floor(p(c, victim, 'burn') / 2);
        m += victim.statuses['shield'] ? Math.min(T.shieldBurnDmgCap, T.shieldBurnDmgPer2 * half) : Math.min(T.burnDmgCap, T.burnDmgPer2 * half);
      }
      return m;
    },
    onTurnEnd(c) {
      const u = c.self;
      if (u.flags['fuckOff'] && ammoOf(c) < T.ammoMax) {
        reloadAR(c);
        c.log(`${NAME} recharge ses Acceleration Round (${T.ammoMax}).`, 'info', { uid: u.uid });
      }
      if (!overheat(u) && eyeOf(u) <= 0) {
        u.flags['overheat'] = true;
        c.clearStatus(u, 'accelerating_future');
        c.log(`${NAME} : Eye of Precognition - OVERHEAT !`, 'transform', { uid: u.uid, overheat: true });
        if (!u.flags['reloaded']) {
          u.flags['reloaded'] = true;
          reloadAR(c);
        }
        if (!Number(u.flags['disposal'] ?? 0)) u.flags['disposal'] = 1;
      }
      if (u.flags['disgrace']) {
        u.flags['disgrace'] = false;
        c.addStatus(u, 'shin_disgrace', 1, 0, { next: true });
      }
      if (u.flags['recoverNow'] && u.staggered) {
        u.flags['recoverNow'] = false;
        u.staggered = false;
        u.staggerLeft = 0;
        c.log(`${NAME} récupère immédiatement du Stagger (une fois par combat).`, 'stagger', { uid: u.uid, recover: true });
      }
    },
  },
};
