import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';
import { TOORU_SKILLS, TOORU_TUNING as TT, n, tooru, calamity, omen } from './tooru';
import { TOORUH_SKILLS, TOORUH_TUNING as H, tooruh } from './tooruh';
import { WOU_SKILLS, wou } from './wou';

// =====================================================================
//  TOORU — LES TROIS FORMES, dans un seul personnage (900 PV).
//  Au fil du combat, ce qui le protège se fissure :
//    PV > 600  : WONDER OF U seul (le Stand, automatique, sous les traits d'Akefu)
//    PV 300-600 : TOORU & WONDER OF U (le Rock Human et son Stand, de concert)
//    PV < 300  : TOORU seul (le Stand est brisé, il se bat avec ses insectes de roche)
//  Même kit que les trois versions jouables séparément, qui se remplacent à chaque seuil.
// =====================================================================
export const phaseOf = (u: Unit): 1 | 2 | 3 => {
  const r = u.hp / Math.max(1, u.maxHp);
  return r > 2 / 3 ? 1 : r > 1 / 3 ? 2 : 3;
};
const PH_NAME = ['', 'Wonder of U', 'Tooru & Wonder of U', 'Tooru'];

const wrap = (sk: SkillDef, id: string, ph: 1 | 2 | 3, replaces?: string): SkillDef => ({
  ...sk, id, ...(replaces ? { replaces } : {}),
  available: (u, s) => phaseOf(u) === ph && (!sk.available || sk.available(u, s)),
});
const base = ['wt_s1', 'wt_s2', 'wt_s3', 'wt_ex', 'wt_def'];
const skills: SkillDef[] = [
  ...WOU_SKILLS.map((k, i) => wrap(k, base[i], 1)),
  ...TOORU_SKILLS.map((k, i) => wrap(k, `wt2_${base[i].slice(3)}`, 2, base[i])),
  ...TOORUH_SKILLS.map((k, i) => wrap(k, `wt3_${base[i].slice(3)}`, 3, base[i])),
];

/** Change de forme si un seuil de PV a été franchi. */
function sync(c: Ctx): void {
  const u = c.self; const p = phaseOf(u); const was = n(u, 'ph') || 1;
  if (p === was) return;
  u.flags['ph'] = p;
  if (p === 2) {
    c.log('Tooru se manifeste derrière son Stand : le Rock Human et Wonder of U agissent de concert.', 'transform', { uid: u.uid, transform: true });
    c.addStatus(u, 'protection', 2, 0, { next: true });
  } else {
    c.log('Les bulles ont brisé Wonder of U : il ne reste que Tooru, ses insectes et sa prudence.', 'transform', { uid: u.uid, transform: true });
    c.setRes(u, 'flow', 0);
    c.addRes(u, 'hive', 3);
    c.addStatus(u, 'protection', H.safetyProtect, 0, { next: true });
  }
}

export const wutooru: CharacterDef = {
  id: 'wutooru', name: 'Tooru : trois formes', title: 'Wonder of U → Tooru', franchise: 'JoJo (Part 8)', color: '#b8964e',
  source: "JoJo's Bizarre Adventure : JoJolion (adaptation)", official: false,
  description: "Tout le parcours de Tooru en un seul personnage. Il commence comme Wonder of U, calamité automatique et insaisissable. À 600 PV, le Rock Human se révèle derrière son Stand. À 300 PV, le Stand est brisé et il ne reste que Tooru, ses insectes et son sursis de Locacaca.",
  hp: 450, speed: [2, 5], defense: 55, offense: 52, staggerThresholds: [50],
  res: wou.res,
  // Résistances propres à chaque forme : Stand (illusion, rien de contondant ne l'atteint), duo (peau de roche, pas de tranchant), Tooru seul (chair fragile au tranchant, corps de roche contre le contondant).
  resFor: (u) => { const p = phaseOf(u); return p === 1 ? wou.res : p === 2 ? tooru.res : tooruh.res; },
  sinRes: { wrath: 1.25, lust: 1, sloth: 0.75, gluttony: 1.5, gloom: 0.9, pride: 1.25, envy: 1 },
  skills,
  statuses: [calamity, omen],
  resources: [
    { key: 'flow', label: 'Flow', max: TT.flowMax, initial: 0, color: '#c9a24e', counter: true, desc: 'Formes Wonder of U et Tooru & Wonder of U. +1 par tour, +1 par malheur provoqué. Remis à 0 quand le Stand est brisé.' },
    { key: 'hive', label: 'Nid', max: H.hiveMax, initial: 0, color: '#a88a55', counter: true, desc: `Forme Tooru seul. Insectes de roche : +${H.hivePerTurn} par tour, +${H.hivePerHit} quand il est touché.` },
  ],
  passives: [
    { id: 'phases', icon: 'tooru_wou.webp', name: 'Les trois formes', description: 'PV > 600 : Wonder of U seul. PV 300 à 600 : Tooru & Wonder of U. PV < 300 : Tooru seul. Chaque forme a son propre kit, qui remplace le précédent à chaque seuil.' },
    ...wou.passives!.map((p) => ({ ...p, id: `w_${p.id}`, name: `[Wonder of U] ${p.name}` })),
    ...tooru.passives!.filter((p) => ['karma', 'rock'].includes(p.id)).map((p) => ({ ...p, id: `u_${p.id}`, name: `[Tooru & WoU] ${p.name}` })),
    ...tooruh.passives!.filter((p) => ['bugs', 'safety', 'loca'].includes(p.id)).map((p) => ({ ...p, id: `h_${p.id}`, name: `[Tooru] ${p.name}` })),
    { id: 'mango', icon: 'tooru_mango.webp', name: 'Mango Allergy', description: 'Allergique aux mangues : subit 50 % de dégâts en plus des attaques Gluttony.' },
  ],
  notes: [
    'Résistances par forme : Wonder of U = Slash Normal / Pierce Fatal / Blunt Ineffective. Tooru & WoU = Slash Ineffective / Pierce Fatal / Blunt Normal. Tooru seul = Slash Fatal / Pierce Normal / Blunt Ineffective.',
    'Les seuils se calculent sur les PV max : 2/3 et 1/3 (600 et 300 pour 900 PV).',
    'Les kits de chaque forme sont les mêmes que « Wonder of U », « Tooru & Wonder of U » et « Tooru (Rock Human) ».',
  ],
  hooks: {
    onBattleStart(c) { c.self.flags['ph'] = phaseOf(c.self); },
    onTurnStart(c) {
      sync(c);
      const p = phaseOf(c.self);
      if (p === 3) c.addRes(c.self, 'hive', H.hivePerTurn); else c.addRes(c.self, 'flow', TT.flowPerTurn);
    },
    onTargeted(c, attacker, sk) {
      sync(c);
      const p = phaseOf(c.self);
      if (p === 1) wou.hooks!.onTargeted!(c, attacker, sk);
      else if (p === 2) tooru.hooks!.onTargeted!(c, attacker, sk);
    },
    onDamaged(c, amount, attacker, sk) {
      sync(c);
      if (phaseOf(c.self) === 3) c.addRes(c.self, 'hive', H.hivePerHit);
    },
    damageTakenMod(c, att, sk) { return phaseOf(c.self) === 3 ? tooruh.hooks!.damageTakenMod!(c, att, sk) : 0; },
    onTurnEnd(c) {
      const p = phaseOf(c.self);
      wou.hooks!.onTurnEnd!(c);                 // dissipation post-mortem (si elle est en cours)
      if (p >= 2) tooruh.hooks!.onTurnEnd!(c);  // régénération, Échange Équivalent, déviation
      sync(c);
    },
    onLethal(c, att) {
      const first = phaseOf(c.self) === 1 ? wou : tooruh;
      const second = first === wou ? tooruh : wou;
      return !!(first.hooks!.onLethal!(c, att) || second.hooks!.onLethal!(c, att));
    },
  },
};
