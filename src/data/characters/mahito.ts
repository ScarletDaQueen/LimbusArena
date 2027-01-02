import type { CharacterDef, Ctx, SkillDef, StatusDef, Unit } from '../../engine/types';

// =====================================================================
//  MAHITO — Jujutsu Kaisen. Fléau spécial de grade spécial, né de la haine et de la peur des humains envers les humains.
//  Technique innée : IDLE TRANSFIGURATION (Mui Tenpen) — il remodèle l'âme (donc le corps) de ce qu'il touche, lui-même compris.
//
//  Gimmicks :
//   • ÂME (0-10)             : +1 par tour, +1 par coup de ses mains, +1 quand il est blessé (la haine nourrit le Fléau), +2 par Black Flash.
//                              Paie Body Repel, Polymorphic Soul Isomer, Curtain, l'Instant Spirit Body et le Domaine.
//   • SOUL TOUCH (statut)    : posé sur l'âme touchée (3 max). Chaque cran : +8 % de dégâts de Mahito, ses Rejections font x2 à 3.
//   • REJECTION (statut)     : Soul Multiplicity fusionne deux âmes → réaction de rejet : dégâts fixes en fin de tour.
//                              BODY REPEL détone la Rejection d'un coup.
//   • POLYMORPHIC SOUL ISOMER: des humains transfigurés (jusqu'à 3) attaquent de leur propre chef derrière chaque attaque de Mahito.
//                              Fragiles : détruits quand Mahito perd un Clash ou entre en Stagger.
//   • BLACK FLASH (Kokusen)  : gagner un Clash → le coup suivant est un Black Flash (x2,5) puis « la Zone » 2 tours.
//   • SELF-TRANSFIGURATION   : régénère, ailes / rétrécissement pour esquiver, lame à la place du bras.
//   • INSTANT SPIRIT BODY OF DISTORTED KILLING : forme monstrueuse 3 tours (il arrache son visage humain). Débloque le Domaine.
//   • DOMAIN : SELF-EMBODIMENT OF PERFECTION : touche l'âme de TOUS les ennemis sans contact. Version éclair (0,2 s) moins chère après le 1er usage.
// =====================================================================
export const MAHITO_TUNING = {
  soulMax: 10, soulStart: 2, turnGain: 1, handGain: 1, hurtGain: 1, bfGain: 2,
  touchMax: 3, touchMaxDomain: 5, touchTurns: 3, touchDmg: 0.08, rejectDoubleAt: 3,
  // Black Flash
  bfDmg: 1.5, zoneTurns: 2, zoneDmg: 0.1, zoneCoin: 1,
  // S1
  s1Touch: 1, rendBleed: 3, rendBleedCount: 2,
  // S2
  s2Reject: 2, s2RejectTurns: 3,
  repelCost: 4, repelMult: 2,
  // S3
  isoCost: 3, isoGain: 2, isoMax: 3,
  bladeBelow: 0.6, bladeHeal: 0.1,
  crushCost: 3, crushBind: 1,
  // DEF
  defHeal: 0.06, defHaste: 1, defSoul: 1,
  curtainCost: 2, curtainProtect: 1,
  // forme / domaine
  isbCost: 5, isbTurns: 3, isbTaken: -0.3, isbHeal: 0.15, isbRegen: 0.08,
  domCost: 8, domCostQuick: 6, domTouch: 5, domReject: 3, domRejectTurns: 3, domTurns: 3, domCd: 5, domIsoDmg: 0.2,
  // passifs
  regen: 0.04, regenStaggered: 0,
  soulGuardAt: 5, soulGuard: -0.15,
  reviveCost: 5, reviveHp: 0.25,
};
const T = MAHITO_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;
const n = (u: Unit, k: string): number => Number(u.flags[k] ?? 0);
const isb = (u: Unit): boolean => n(u, 'isb') > 0;
const touched = (u: Unit): number => u.statuses['soul_touch']?.potency ?? 0;
const touch = (c: Ctx, p: number): void => { c.addStatus(tgt(c), 'soul_touch', p, T.touchTurns, { capPotency: T.touchMax }); };
const touchHead = (p: number) => ({ onHead: (c: Ctx) => touch(c, p), headText: `${p} Soul Touch.` });

// ------------------------------------------------------------------ statuts propres à Mahito
const soulTouchStatus: StatusDef = {
  id: 'soul_touch', name: 'Soul Touch', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: T.touchMaxDomain, maxCount: 9,
  desc: `Mahito a touché cette âme : il inflige +${T.touchDmg * 100} % de dégâts par cran, et la Rejection est doublée à ${T.rejectDoubleAt} crans. Dure quelques tours.`,
  onTurnEnd(c, owner) {
    c.removeStatus(owner, 'soul_touch', 0, 1);
  },
};
const rejectionStatus: StatusDef = {
  id: 'rejection', name: 'Rejection', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 30, maxCount: 9,
  desc: "Deux âmes fusionnées se rejettent : fin de tour, dégâts fixes = Potency (x2 si l'âme est très touchée), puis Count -1. Body Repel la fait détoner.",
  onTurnEnd(c, owner, s) {
    const dbl = (owner.statuses['soul_touch']?.potency ?? 0) >= T.rejectDoubleAt ? 2 : 1;
    c.damageFixed(owner, s.potency * dbl, null, 'Rejection');
    c.removeStatus(owner, 'rejection', 0, 1);
  },
};

const perfectionStatus: StatusDef = {
  id: 'perfection', name: 'Self-Embodiment of Perfection', kind: 'debuff', usesPotency: false, usesCount: true, maxCount: 9,
  desc: "Prisonnier du Domaine de Mahito : à chaque tour du Domaine, +5 Soul Touch et 3 Rejection (3 Count). Disparaît à la fin du Domaine.",
  onTurnEnd(c, owner) { c.removeStatus(owner, 'perfection', 0, 1); },
};
const blackFlashStatus: StatusDef = {
  id: 'black_flash', name: 'Black Flash', kind: 'buff', usesPotency: false, usesCount: true, maxCount: 1,
  desc: "Le prochain coup de Mahito qui touche est un BLACK FLASH : +150 % de dégâts, +2 Âme, puis la Zone (2 tours : +10 % dégâts, +1 Coin Power).",
};

// ------------------------------------------------------------------ S1 : Idle Transfiguration (toucher)
const s1: SkillDef = {
  id: 'mah_s1', name: 'Idle Transfiguration', slot: 's1', sin: 'gloom', kind: 'attack', damageType: 'blunt',
  basePower: 3, coinPower: 3, target: 'single',
  available: (u) => !isb(u),
  coins: [touchHead(T.s1Touch), touchHead(T.s1Touch), {}],
  description: `Sa main se pose sur l'âme : 3 pièces contondantes, les 2 premières Head inflige ${T.s1Touch} Soul Touch. Chaque coup porté donne ${T.handGain} Âme.`,
};
const rend: SkillDef = {
  id: 'mah_s1v', name: 'Distorted Killing: Rend', slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 4, coinPower: 4, target: 'single', replaces: 'mah_s1',
  available: (u) => isb(u),
  coins: [touchHead(T.s1Touch), {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bleed', T.rendBleed, T.rendBleedCount), headText: `${T.rendBleed} Bleed / ${T.rendBleedCount} Count.` }],
  conditionText: 'Remplace Idle Transfiguration pendant l\'Instant Spirit Body.',
  description: `Griffes du corps monstrueux : 4 pièces tranchantes, la 1re Head inflige ${T.s1Touch} Soul Touch, la dernière Head inflige ${T.rendBleed} Bleed.`,
};

// ------------------------------------------------------------------ S2 : Soul Multiplicity / Body Repel
const s2: SkillDef = {
  id: 'mah_s2', name: 'Soul Multiplicity', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'pierce',
  basePower: 4, coinPower: 3, target: 'single',
  available: (u, s) => !(u.res['soul'] >= T.repelCost && s.units.some((e) => e.team !== u.team && e.alive && e.statuses['rejection'])),
  coins: [{ onHead: (c) => touch(c, 1), headText: '1 Soul Touch.' }, { onHead: (c) => c.addStatus(tgt(c), 'rejection', T.s2Reject + Math.min(touched(tgt(c)), 2), T.s2RejectTurns), headText: `${T.s2Reject}+ Rejection / ${T.s2RejectTurns} Count (+1 par Soul Touch, max +2).` }],
  description: `Deux âmes fusionnées : 2 pièces perforantes. La dernière Head inflige ${T.s2Reject} Rejection (+1 par Soul Touch, max +2) sur ${T.s2RejectTurns} tours : dégâts fixes en fin de tour.`,
};
const repel: SkillDef = {
  id: 'mah_s22', name: 'Body Repel', slot: 's2', sin: 'envy', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 4, target: 'single', replaces: 'mah_s2',
  cost: { res: 'soul', amount: T.repelCost }, costText: `${T.repelCost} Âme`,
  available: (u, s) => (u.res['soul'] ?? 0) >= T.repelCost && s.units.some((e) => e.team !== u.team && e.alive && !!e.statuses['rejection']),
  coins: [{}, {}, { onHead: (c) => {
    const v = tgt(c); const r = v.statuses['rejection'];
    if (!r) return;
    const dmg = Math.round(r.potency * r.count * T.repelMult);
    c.clearStatus(v, 'rejection');
    c.damageFixed(v, dmg, c.self, 'Body Repel');
    c.log(`Body Repel : la Rejection de ${c.def(v).name} détone (${dmg}).`, 'info', { uid: v.uid });
  }, headText: `Détone la Rejection : Potency x Count x${T.repelMult} dégâts fixes.` }],
  conditionText: `Remplace Soul Multiplicity quand un ennemi porte de la Rejection (${T.repelCost} Âme).`,
  description: `La réaction de rejet est dirigée sur l'adversaire : 3 pièces contondantes, la dernière Head détone toute la Rejection (Potency x Count x${T.repelMult} dégâts fixes). Coûte ${T.repelCost} Âme.`,
};

// ------------------------------------------------------------------ Isomères (attaques indépendantes)
const isoHit: SkillDef = {
  id: 'mah_iso', name: 'Polymorphic Soul Isomer: Charge', slot: 'hidden', sin: 'gloom', kind: 'attack', damageType: 'blunt',
  basePower: 2, coinPower: 3, target: 'single', coins: [{ unbreakable: true }, { unbreakable: true }], available: () => false, unclashable: true,
  description: "Un humain transfiguré se jette sur l'adversaire (attaque indépendante, pièces Unbreakable). +20 % de dégâts pendant le Domaine.",
};
const isoAfter = (c: Ctx): void => {
  const u = c.self; const t = c.target;
  const k = u.res['iso'] ?? 0;
  if (k <= 0 || !t || !t.alive) return;
  for (let i = 0; i < k && t.alive; i++) c.useFree(u, 'mah_iso', t);
};
const withIso = (sk: SkillDef): SkillDef => ({ ...sk, afterAttack: (c: Ctx) => { isoAfter(c); } });

// ------------------------------------------------------------------ S3
const iso: SkillDef = {
  id: 'mah_s3', name: 'Polymorphic Soul Isomer', slot: 's3', sin: 'gloom', kind: 'attack', damageType: 'blunt',
  basePower: 4, coinPower: 3, target: 'single',
  cost: { res: 'soul', amount: T.isoCost }, costText: `${T.isoCost} Âme`,
  available: (u) => !isb(u) && n(u, 'bladeMode') <= 0 && (u.res['soul'] ?? 0) >= T.isoCost,
  onUse(c) { c.addRes(c.self, 'iso', T.isoGain); c.log(`Mahito fusionne des âmes : ${T.isoGain} Isomer(s) apparaissent !`, 'info', { uid: c.self.uid }); },
  coins: [touchHead(1), {}],
  conditionText: `${T.isoCost} Âme. Remplacé par Self-Transfiguration sous ${T.bladeBelow * 100} % PV.`,
  description: `Fusionne des âmes à faible rejet : +${T.isoGain} Isomer (max ${T.isoMax}) puis 2 pièces contondantes. Chaque Isomer attaque seul derrière CHAQUE attaque de Mahito (2 pièces). Un Isomer est détruit quand Mahito perd un Clash ; tous disparaissent au Stagger. Coûte ${T.isoCost} Âme.`,
};
const blade: SkillDef = {
  id: 'mah_s33', name: 'Self-Transfiguration: Blade', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'slash',
  basePower: 5, coinPower: 3, target: 'single', replaces: 'mah_s3',
  available: (u) => !isb(u) && u.hp < u.maxHp * T.bladeBelow,
  coins: [{}, {}, touchHead(1)],
  afterAttack(c) { c.heal(c.self, Math.round(c.self.maxHp * T.bladeHeal)); c.addRes(c.self, 'soul', 1); },
  conditionText: `Remplace Polymorphic Soul Isomer sous ${T.bladeBelow * 100} % PV.`,
  description: `Son bras devient une lame : 3 pièces tranchantes, la dernière Head inflige 1 Soul Touch. Il remodèle sa propre âme : soigne ${T.bladeHeal * 100} % de ses PV max et +1 Âme.`,
};
const crush: SkillDef = {
  id: 'mah_s3v', name: 'Distorted Killing: Crush', slot: 's3', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 4, target: 'single', replaces: 'mah_s3',
  cost: { res: 'soul', amount: T.crushCost }, costText: `${T.crushCost} Âme`,
  available: (u) => isb(u) && (u.res['soul'] ?? 0) >= T.crushCost,
  coins: [{}, {}, {}, { onHead: (c) => c.addStatus(tgt(c), 'bind', T.crushBind, 0, { next: true }), headText: `${T.crushBind} Bind (prochain tour).` }],
  conditionText: `Remplace Polymorphic Soul Isomer pendant l'Instant Spirit Body (${T.crushCost} Âme).`,
  description: `Le corps de l'Instant Spirit Body écrase sa cible : 4 pièces contondantes, la dernière Head inflige ${T.crushBind} Bind. Coûte ${T.crushCost} Âme.`,
};

// ------------------------------------------------------------------ DEF
const def: SkillDef = {
  id: 'mah_def', name: 'Metamorphosis: Shrink', slot: 'def', sin: 'envy', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 4, target: 'self', coins: [{}],
  available: (u, s) => !((u.res['soul'] ?? 0) >= T.curtainCost && s.units.some((a) => a.team === u.team && a.uid !== u.uid && a.alive)),
  description: `Il rétrécit, déforme son corps, fait pousser des ailes pour esquiver (1 pièce). Parade réussie : soigne ${T.defHeal * 100} % PV max, +${T.defHaste} Haste (prochain tour) et +${T.defSoul} Âme.`,
  onClashWin(c) {
    c.heal(c.self, Math.round(c.self.maxHp * T.defHeal));
    c.addStatus(c.self, 'haste', T.defHaste, 0, { next: true });
    c.addRes(c.self, 'soul', T.defSoul);
  },
};
const curtain: SkillDef = {
  id: 'mah_def2', name: 'Curtain', slot: 'def', sin: 'pride', kind: 'evade', damageType: 'blunt',
  basePower: 4, coinPower: 4, target: 'self', coins: [{}], replaces: 'mah_def',
  cost: { res: 'soul', amount: T.curtainCost }, costText: `${T.curtainCost} Âme`,
  available: (u, s) => (u.res['soul'] ?? 0) >= T.curtainCost && s.units.some((a) => a.team === u.team && a.uid !== u.uid && a.alive),
  conditionText: `Remplace Shrink quand il a un allié en vie (${T.curtainCost} Âme).`,
  description: `Tobari : un voile d'énergie maudite isole la zone. Il pare (1 pièce) et donne ${T.curtainProtect} Protection (prochain tour) à lui et à ses alliés. Coûte ${T.curtainCost} Âme.`,
  onUse(c) { for (const a of c.alliesOf(c.self)) if (a.alive) c.addStatus(a, 'protection', T.curtainProtect, 0, { next: true }); },
};

// ------------------------------------------------------------------ EX : Instant Spirit Body puis Domaine
const isbSkill: SkillDef = {
  id: 'mah_ex', name: 'Instant Spirit Body of Distorted Killing', slot: 'ex', sin: 'wrath', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  cost: { res: 'soul', amount: T.isbCost }, costText: `${T.isbCost} Âme`,
  available: (u) => !isb(u) && (u.res['soul'] ?? 0) >= T.isbCost,
  conditionText: `${T.isbCost} Âme. Une seule forme à la fois.`,
  description: `Il arrache son visage humain : forme monstrueuse (comme Hanami) pendant ${T.isbTurns} tours. Dégâts subis ${T.isbTaken * 100} %, régénère ${T.isbRegen * 100} % PV max par tour, soigne ${T.isbHeal * 100} % sur-le-champ. Griffes et Crush remplacent Idle Transfiguration et l'Isomer. Débloque le DOMAINE. Revient à l'humain en Stagger. Coûte ${T.isbCost} Âme.`,
  onUse(c) {
    const u = c.self;
    u.flags['isb'] = T.isbTurns;
    c.heal(u, Math.round(u.maxHp * T.isbHeal));
    c.log('Mahito déchire son visage : INSTANT SPIRIT BODY OF DISTORTED KILLING !', 'info', { uid: u.uid });
  },
};
const applyDomain = (c: Ctx, u: Unit): void => {
  for (const e of c.enemiesOf(u)) {
    if (!e.alive) continue;
    c.addStatus(e, 'soul_touch', T.domTouch, T.touchTurns, { capPotency: T.touchMaxDomain });
    c.addStatus(e, 'rejection', T.domReject, T.domRejectTurns, { capPotency: Math.max(T.domReject, e.statuses['rejection']?.potency ?? 0) });
    c.addStatus(e, 'perfection', 0, 1, { set: true });
  }
};
const domain: SkillDef = {
  id: 'mah_ex2', name: 'Domain Expansion: Self-Embodiment of Perfection', slot: 'ex', sin: 'gloom', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, replaces: 'mah_ex', coins: [],
  cost: { res: 'soul', amount: T.domCost }, costText: `${T.domCost} Âme (${T.domCostQuick} après le 1er usage)`,
  available: (u) => isb(u) && n(u, 'domCd') <= 0 && n(u, 'domain') <= 0 && (u.res['soul'] ?? 0) >= (n(u, 'domUsed') > 0 ? T.domCostQuick : T.domCost),
  conditionText: `Pendant l'Instant Spirit Body. ${T.domCost} Âme (${T.domCostQuick} après le 1er usage : la version éclair de 0,2 s). Recharge ${T.domCd} tours.`,
  description: `Self-Embodiment of Perfection : un espace noir, des mains géantes en fleur. N'inflige AUCUN dégât et ne peut pas être clashé (touche sûre). Pendant ${T.domTurns} tours : le décor change, chaque ennemi reçoit « Self-Embodiment of Perfection » et, à chaque tour, ${T.domTouch} Soul Touch + ${T.domReject} Rejection (${T.domRejectTurns} Count). Dans le Domaine, TOUTES les pièces de Mahito sont Unbreakable et ses Isomers font +${T.domIsoDmg * 100} % de dégâts. Coûte ${T.domCost} Âme, ${T.domCostQuick} ensuite. Recharge ${T.domCd} tours.`,
  onUse(c) {
    const u = c.self;
    if (n(u, 'domUsed') > 0) c.addRes(u, 'soul', T.domCost - T.domCostQuick);
    u.flags['domUsed'] = n(u, 'domUsed') + 1;
    u.flags['domCd'] = T.domCd + 1;
    u.flags['domain'] = T.domTurns;
    applyDomain(c, u);
    c.log('DOMAIN EXPANSION : SELF-EMBODIMENT OF PERFECTION !', 'info', { uid: u.uid });
  },
};

// ------------------------------------------------------------------ revert de forme
function endDomain(c: Ctx, why: string): void {
  const u = c.self;
  if (n(u, 'domain') <= 0) return;
  u.flags['domain'] = 0;
  for (const e of c.enemiesOf(u)) c.clearStatus(e, 'perfection');
  c.log(`Le Domaine de Mahito se dissipe (${why}).`, 'info', { uid: u.uid });
}
function endIsb(c: Ctx, why: string): void {
  const u = c.self;
  if (!isb(u)) return;
  u.flags['isb'] = 0;
  c.log(`Mahito reprend forme humaine (${why}).`, 'info', { uid: u.uid });
}

const skills: SkillDef[] = [
  withIso(s1), withIso(rend), withIso(s2), withIso(repel), withIso(iso), blade, crush, isoHit, def, curtain, isbSkill, domain,
];

export const mahito: CharacterDef = {
  id: 'mahito', name: 'Mahito', title: 'Cursed Spirit of Humanity', franchise: 'Jujutsu Kaisen', color: '#8fb6c9',
  source: 'Jujutsu Kaisen (adaptation)', official: false,
  description: "Fléau spécial né de la haine des hommes pour les hommes. Il remodèle les âmes d'un simple toucher, se régénère, se déforme à volonté, et atteint son apogée avec l'Instant Spirit Body et son Domaine.",
  hp: 230, speed: [3, 6], defense: 55, offense: 58, staggerThresholds: [50],
  res: { slash: 0.25, pierce: 0.25, blunt: 0.25 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 0.85, pride: 1, envy: 1.25 },
  skills,
  resources: [
    { key: 'soul', label: 'Âme', max: T.soulMax, initial: T.soulStart, color: '#8fb6c9', counter: true, desc: `+${T.turnGain} par tour, +${T.handGain} par coup de ses mains, +${T.hurtGain} quand il est blessé, +${T.bfGain} par Black Flash. Paie ses techniques.` },
    { key: 'iso', label: 'Isomer', max: T.isoMax, initial: 0, color: '#c9a3d6', counter: true, bullets: true, desc: 'Humains transfigurés : chacun attaque derrière chaque attaque de Mahito.' },
  ],
  statuses: [soulTouchStatus, rejectionStatus, perfectionStatus, blackFlashStatus],
  unbreakableCoins: (u) => n(u, 'domain') > 0,
  passives: [
    { id: 'hatred', icon: 'mah_hatred.webp', name: "Born of Humanity's Hatred", description: `Fléau spécial né de la haine des hommes : +${T.turnGain} Âme par tour, +${T.hurtGain} quand il est blessé.` },
    { id: 'idle', icon: 'mah_idle.webp', name: 'Idle Transfiguration (Mui Tenpen)', description: `Ses mains remodèlent l'âme : chaque coup de ses mains donne ${T.handGain} Âme et pose du Soul Touch (+${T.touchDmg * 100} % de dégâts par cran contre cette âme).` },
    { id: 'soulbody', icon: 'mah_soulbody.webp', name: 'Soul Is the Body', description: `Les attaques physiques sont presque inutiles : -${Math.abs(T.soulGuard) * 100} % de dégâts subis tant qu'il a ${T.soulGuardAt}+ Âme. Les dégâts fixes (Rejection, Bleed...) l'atteignent normalement.` },
    { id: 'mend', icon: 'mah_mend.webp', name: 'Soul Mending', description: `Il se soigne en remodelant son âme : +${T.regen * 100} % PV max en fin de tour (${T.isbRegen * 100} % en Instant Spirit Body). Rien en Stagger. Un coup fatal est annulé une fois par combat avec ${T.reviveCost}+ Âme (revient à ${T.reviveHp * 100} % PV).` },
    { id: 'kokusen', icon: 'mah_kokusen.webp', name: 'Black Flash (Kokusen)', description: `COMMENT L'OBTENIR (le statut « Black Flash » apparaît sur Mahito) : 1) GAGNER un Clash, ou 2) attaquer un ennemi qui a déjà ${T.touchMax} Soul Touch (1 fois par tour). EFFET : son prochain coup qui touche devient un BLACK FLASH : +${T.bfDmg * 100} % de dégâts et +${T.bfGain} Âme, puis la Zone (${T.zoneTurns} tours : +${T.zoneDmg * 100} % de dégâts, +${T.zoneCoin} Coin Power). Le statut disparaît en fin de tour s'il n'a pas servi.` },
    { id: 'isomer', icon: 'mah_isomer.webp', name: 'Polymorphic Soul Isomer', description: `Ses Isomers attaquent seuls derrière chacune de ses attaques. Ils sont fragiles : un Clash perdu en détruit un, le Stagger les détruit tous.` },
    { id: 'domain', icon: 'mah_domain.webp', name: 'Domain: Self-Embodiment of Perfection', description: `Débloqué par l'Instant Spirit Body. Aucun dégât, non clashable. Pendant ${T.domTurns} tours : décor du Domaine, ${T.domTouch} Soul Touch + ${T.domReject} Rejection sur tous les ennemis à chaque tour, pièces de Mahito Unbreakable, Isomers +${T.domIsoDmg * 100} % de dégâts. Après un 1er usage, la version éclair coûte ${T.domCostQuick} Âme au lieu de ${T.domCost}.` },
  ],
  notes: [
    "Il ne se soigne pas par magie : sa « régénération » est une transfiguration de sa propre âme. Les dégâts d'âme (fixes) comptent donc plus que les coups physiques.",
    "Canon : Instant Spirit Body = déchire son visage humain ; Domaine = mains en fleur dans un espace noir ; Black Flash appris pendant l'incident de Shibuya.",
  ],
  hooks: {
    onBattleStart(c) { c.self.flags['reviveUsed'] = false; },
    onTurnStart(c) {
      const u = c.self;
      c.addRes(u, 'soul', T.turnGain);
      if (n(u, 'isb') > 0) {
        u.flags['isb'] = n(u, 'isb') - 1;
        if (n(u, 'isb') <= 0) c.log('Mahito reprend forme humaine (fin de la forme).', 'info', { uid: u.uid });
      }
      if (n(u, 'zone') > 0) u.flags['zone'] = n(u, 'zone') - 1;
      if (n(u, 'domCd') > 0) u.flags['domCd'] = n(u, 'domCd') - 1;
      if (n(u, 'domain') > 0) {
        u.flags['domain'] = n(u, 'domain') - 1;
        if (n(u, 'domain') > 0) applyDomain(c, u); else endDomain(c, 'fin du Domaine');
      }
      u.flags['bfTouch'] = 0;
    },
    onTurnEnd(c) {
      const u = c.self;
      u.flags['bf'] = 0;
      c.clearStatus(u, 'black_flash');
      if (!u.alive || u.staggered) return;
      const pct = isb(u) ? T.isbRegen : T.regen;
      if (u.hp < u.maxHp) c.heal(u, Math.round(u.maxHp * pct));
    },
    onSkillUsed(c, sk) {
      // Black Flash, 2e condition : frapper une âme déjà pleinement touchée (3 Soul Touch), une fois par tour.
      const t = c.target; const u = c.self;
      if (sk.def.slot !== 'hidden' && sk.def.kind === 'attack' && sk.def.target !== 'self' && t && touched(t) >= T.touchMax && !n(u, 'bfTouch') && n(u, 'bf') <= 0) {
        u.flags['bfTouch'] = 1; u.flags['bf'] = 1;
        c.addStatus(u, 'black_flash', 1, 0, { set: true });
        c.log("L'âme est parfaitement touchée : BLACK FLASH imminent !", 'info', { uid: u.uid });
      }
    },
    onClashResult(c, sk, won) {
      const u = c.self;
      if (won) {
        u.flags['bf'] = 1;
        c.addStatus(u, 'black_flash', 1, 0, { set: true });
        c.log('Les étincelles noires crépitent... BLACK FLASH imminent !', 'info', { uid: u.uid });
      } else if ((u.res['iso'] ?? 0) > 0 && sk.def.id !== 'mah_iso') {
        c.addRes(u, 'iso', -1);
        c.log('Un Isomer est détruit !', 'info', { uid: u.uid });
      }
    },
    onHitDealt(c, _a, victim, sk) {
      const u = c.self;
      if (sk.def.slot !== 'hidden' && sk.def.id !== 'mah_def' && !sk.def.cost) c.addRes(u, 'soul', T.handGain);
      if (n(u, 'bf') > 0) {
        u.flags['bf'] = 0;
        c.clearStatus(u, 'black_flash');
        u.flags['zone'] = T.zoneTurns + 1;
        c.addRes(u, 'soul', T.bfGain);
        c.log(`BLACK FLASH ! (${c.def(victim).name})`, 'info', { uid: u.uid });
      }
    },
    onDamaged(c, amount) { if (amount > 0) c.addRes(c.self, 'soul', T.hurtGain); },
    onStagger(c) {
      c.self.res['iso'] = 0;
      endIsb(c, 'Stagger');
      endDomain(c, 'Stagger');
    },
    damageDealtMod(c, victim, sk) {
      const u = c.self;
      return (sk?.def.id === 'mah_iso' && n(u, 'domain') > 0 ? T.domIsoDmg : 0) + (n(u, 'bf') > 0 ? T.bfDmg : 0) + (n(u, 'zone') > 0 ? T.zoneDmg : 0) + touched(victim) * T.touchDmg;
    },
    coinPowerMod(c) { return n(c.self, 'zone') > 0 ? T.zoneCoin : 0; },
    damageTakenMod(c) {
      const u = c.self;
      return (isb(u) ? T.isbTaken : 0) + ((u.res['soul'] ?? 0) >= T.soulGuardAt ? T.soulGuard : 0);
    },
    onLethal(c) {
      const u = c.self;
      if (u.flags['reviveUsed'] || (u.res['soul'] ?? 0) < T.reviveCost) return false;
      u.flags['reviveUsed'] = true;
      c.addRes(u, 'soul', -T.reviveCost);
      u.hp = Math.max(1, Math.round(u.maxHp * T.reviveHp));
      u.invulnerable = true;
      for (const id of ['bleed', 'burn', 'rupture', 'sinking', 'tremor']) c.clearStatus(u, id);
      c.log("Mahito remodèle son âme au dernier instant... il n'est pas encore mort !", 'revive', { uid: u.uid });
      return true;
    },
  },
};
