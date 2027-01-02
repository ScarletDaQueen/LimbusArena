import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';
import { TOORU_TUNING as TT, calamity, disaster, n, omen, raise } from './tooru';

// =====================================================================
//  WONDER OF U — le Stand SEUL. Automatique, conscient, à portée quasi infinie.
//  Il prend l'apparence du Dr Akefu, projette des illusions qui traversent murs et vitres, et
//  déchaîne la Calamité sur quiconque le poursuit (ou voit le dos de son porteur). Il persiste même après la mort de Tooru.
//  Faiblesses : l'inaction (Josuke l'a contourné en restant immobile) et les bulles de Soft & Wet : Go Beyond.
// =====================================================================
export const WOU_TUNING = {
  phaseFlow: 1,
  s1Bleed: 2, s1BleedCount: 2,
  s2Cal: 1,
  s3Cal: 3, s3Omen: 2,
  exCost: 6, exCal: 2, exBase: 3,
  defCal: 1, defFlow: 1,
  pmHealPct: 0.25, pmTurns: 2, pmCalBonus: 1,
  regen: 0,
};
const W = WOU_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;

const s1: SkillDef = {
  id: 'wou_s1', name: 'Drained of Blood', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', W.s1Bleed, W.s1BleedCount), headText: `${W.s1Bleed}/${W.s1BleedCount} Bleed.` },
    { onHit: (c) => { c.addStatus(tgt(c), 'bleed', W.s1Bleed, W.s1BleedCount); raise(c, tgt(c), 1); }, headText: `${W.s1Bleed}/${W.s1BleedCount} Bleed et +1 Calamité.` },
  ],
  description: `La calamité vide la cible de son sang (comme Jobin). 2 pièces perforantes : ${W.s1Bleed}/${W.s1BleedCount} Bleed par pièce qui touche, et la dernière ajoute +1 Calamité.`,
};
const s2: SkillDef = {
  id: 'wou_s2', name: 'Through the Glass', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 5, coinPower: 4, target: 'single', unclashable: true,
  coins: [{}, { onHit: (c) => { raise(c, tgt(c), W.s2Cal); disaster(c, c.self, tgt(c), null); }, headText: `+${W.s2Cal} Calamité puis un malheur.` }],
  description: `Une illusion d'Akefu traverse murs et vitres sans être arrêtée (inclassable). 2 pièces contondantes : la dernière qui touche donne +${W.s2Cal} Calamité et déclenche un malheur.`,
};
const s3: SkillDef = {
  id: 'wou_s3', name: 'Photograph of the Back', slot: 's3', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 8, coinPower: 5, target: 'single', unclashable: true,
  coins: [{
    onHit: (c) => { raise(c, tgt(c), W.s3Cal); c.addStatus(tgt(c), 'omen', 0, W.s3Omen); c.log('Il a vu le dos du Stand : le Mauvais présage le suit.', 'info', { uid: tgt(c).uid }); },
    headText: `+${W.s3Cal} Calamité et ${W.s3Omen} Mauvais présage.`,
  }],
  description: `Comme Mamezuku montrant la photo du dos : la cible qui l'a vu est condamnée. 1 pièce inclassable ; si elle touche : +${W.s3Cal} Calamité et ${W.s3Omen} Mauvais présage (à la fin de son tour, s'il attaque n'importe qui, un malheur le frappe).`,
};
const ex: SkillDef = {
  id: 'wou_ex', name: 'Poor Tom', slot: 'ex', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'single', unclashable: true, coins: [],
  cost: { res: 'flow', amount: W.exCost }, costText: `${W.exCost} Flow`, conditionText: `${W.exCost} Flow.`,
  description: `Comme Poor Tom, mort d'avoir poursuivi Tooru. +${W.exCal} Calamité à la cible, puis ${W.exBase} malheurs + 1 par tranche de 2 niveaux de sa Calamité. Coûte ${W.exCost} Flow.`,
  onUse(c) {
    const t = tgt(c);
    if (!t || !t.alive) return;
    const lvl = raise(c, t, W.exCal);
    const k = W.exBase + Math.floor(lvl / 2);
    c.log(`« Ozon Baby's Pressure » : ${k} malheurs s'abattent sur ${c.def(t).name}.`, 'ultimate', { uid: t.uid });
    for (let i = 0; i < k; i++) disaster(c, c.self, t, null);
  },
};
const def: SkillDef = {
  id: 'wou_def', name: 'Stay Idle', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'self', coins: [{}], conditionText: 'Défense.',
  description: `Ne rien faire : ce qui n'existe pas ne peut pas être touché. Parade réussie : +${W.defCal} Calamité à l'attaquant et +${W.defFlow} Flow.`,
  onClashWin(c) { const t = c.target; if (t && t.alive) raise(c, t, W.defCal); c.addRes(c.self, 'flow', W.defFlow); },
};

export const wou: CharacterDef = {
  id: 'wou', name: 'Wonder of U', title: 'The Automatic Calamity', franchise: 'JoJo (Part 8)', color: '#7a8fb8',
  source: "JoJo's Bizarre Adventure : JoJolion (adaptation)", official: false,
  description: "Le Stand de Tooru, livré à lui-même : une calamité automatique, consciente, à portée infinie. Il n'attaque presque pas : il attend que quelqu'un le poursuive.",
  hp: 200, speed: [3, 6], defense: 48, offense: 50, staggerThresholds: [50],
  res: { slash: 1, pierce: 2, blunt: 0.25 },
  sinRes: { wrath: 1, lust: 1, sloth: 0.5, gluttony: 1, gloom: 1, pride: 1.25, envy: 1 },
  skills: [s1, s2, s3, ex, def],
  statuses: [calamity, omen],
  resources: [
    { key: 'flow', label: 'Flow', max: TT.flowMax, initial: 0, color: '#7a8fb8', counter: true, desc: `+${TT.flowPerTurn} par tour, +${TT.flowPerDisaster} par malheur provoqué. ${W.exCost} : Poor Tom.` },
  ],
  passives: [
    { id: 'auto', icon: 'wou_auto.webp', name: 'Automatic Calamity', description: "Tout ennemi qui l'attaque subit un malheur avant que son coup n'arrive (Calamité +1 à chaque poursuite). Mêmes malheurs que Tooru : débris, glissade, collatéral, rebond, catastrophe. Seuls ceux qui le visent sont touchés." },
    { id: 'illusion', icon: 'wou_illusion.webp', name: 'Illusion Projection', description: "Il apparaît sous les traits d'Akefu à travers n'importe quelle surface : la PREMIÈRE attaque qui le vise est annulée (ce n'était qu'une illusion)… mais la Calamité la frappe quand même." },
    { id: 'persist', icon: 'wou_persist.webp', name: 'Post-Mortem Persistence', description: `Une fois par combat, un coup fatal le laisse à ${W.pmHealPct * 100} % de ses PV : il subsiste comme pure manifestation de calamité pendant ${W.pmTurns} tours (+${W.pmCalBonus} Calamité supplémentaire par poursuite), puis se dissipe.` },
    { id: 'gobeyond', icon: 'wou_bubble.webp', name: 'Go Beyond', description: 'Faiblesse : les bulles de Soft & Wet ignorent la logique du monde. Perforant Fatal, et Contondant Ineffective (il traverse les impacts).' },
  ],
  notes: [
    'Il n\'a pas de corps propre : inutile de le viser si on ne veut pas de malheurs. Le plus sage est de l\'ignorer, ou de rester immobile.',
    'Sans Tooru, il ne se soigne pas et n\'a ni insectes ni fruit : il est fragile.',
  ],
  hooks: {
    onTurnStart(c) { c.addRes(c.self, 'flow', TT.flowPerTurn); },
    onTargeted(c, attacker, sk) {
      const u = c.self;
      raise(c, attacker, TT.calPerPursuit + (n(u, 'pm') > 0 ? W.pmCalBonus : 0));
      disaster(c, u, attacker, sk);
      if (!n(u, 'illu')) {
        u.flags['illu'] = 1;
        sk.cancelled = true;
        c.log('Illusion : le coup traverse Akefu sans rien toucher.', 'info', { uid: u.uid });
      }
    },
    onTurnEnd(c) {
      const u = c.self;
      if (n(u, 'pm') > 0) {
        u.flags['pm'] = n(u, 'pm') - 1;
        if (n(u, 'pm') === 0) { c.log('Wonder of U se dissipe.', 'ultimate', { uid: u.uid }); c.damageFixed(u, u.hp + u.maxHp, null, 'Dissipation'); }
      }
    },
    onLethal(c) {
      const u = c.self;
      if (n(u, 'pmused')) return false;
      u.flags['pmused'] = 1; u.flags['pm'] = W.pmTurns;
      u.hp = Math.max(1, Math.round(u.maxHp * W.pmHealPct));
      c.log('Wonder of U persiste : sa Calamité ne s\'éteint pas avec lui.', 'revive', { uid: u.uid });
      return true;
    },
  },
};

export const WOU_SKILLS: SkillDef[] = [s1, s2, s3, ex, def];
