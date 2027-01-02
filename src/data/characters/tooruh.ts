import type { CharacterDef, Ctx, SkillDef, Unit } from '../../engine/types';
import { TOORU_TUNING as TT, n } from './tooru';

// =====================================================================
//  TOORU (Rock Human) — le Rock Human SEUL, sans son Stand : pas de Calamité.
//  Celui qui a vécu ~17 ans dans un nid de frelons, qui se fait passer pour le Dr Satoru Akefu,
//  prudent, cruel sous le masque, allergique aux mangues. Il se bat avec ses insectes de roche
//  (« Do Do Do, De Da Da Da » / « Ob-La-Di, Ob-La-Da »), se régénère, et mange un Locacaca quand tout se gâte.
// =====================================================================
export const TOORUH_TUNING = {
  hiveMax: 12, hivePerTurn: 1, hivePerHit: 1,
  s1Bleed: 3, s1BleedCount: 3, s1Throat: 4, s1ThroatCount: 3, s1ThroatPower: 4,
  s2Protect: 3, s2Deflect: 0.3, s2Hive: 2,
  s3Cost: 6, s3Bleed: 3, s3BleedCount: 3,
  exProtect: 2,
  defBleed: 2, defBleedCount: 2, defHive: 2,
  safetyProtect: 2,
};
const H = TOORUH_TUNING;
const tgt = (c: Ctx): Unit => c.target as Unit;

const s1: SkillDef = {
  id: 'th_s1', name: 'Do Do Do, De Da Da Da', slot: 's1', sin: 'sloth', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'single',
  coins: [
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', H.s1Bleed, H.s1BleedCount), headText: `${H.s1Bleed}/${H.s1BleedCount} Bleed.` },
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', H.s1Bleed, H.s1BleedCount), headText: `${H.s1Bleed}/${H.s1BleedCount} Bleed.` },
    { onHead: (c) => c.addStatus(tgt(c), 'bleed', H.s1Throat, H.s1ThroatCount), headText: `Vise la gorge : ${H.s1Throat}/${H.s1ThroatCount} Bleed.` },
  ],
  description: `Les insectes de roche jaillissent et piquent, en visant la gorge. 3 pièces perforantes : chaque pièce qui touche inflige ${H.s1Bleed}/${H.s1BleedCount} Bleed ; la dernière, si Head, ${H.s1Throat}/${H.s1ThroatCount} Bleed.`,
};
const s2: SkillDef = {
  id: 'th_s2', name: 'Ob-La-Di, Ob-La-Da', slot: 's2', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 6, coinPower: 4, target: 'single',
  coins: [{}, {}],
  afterAttack(c) {
    c.addStatus(c.self, 'protection', H.s2Protect, 0, { next: true });
    c.self.flags['defl'] = 2;
    c.addRes(c.self, 'hive', H.s2Hive);
    c.log('Les insectes se multiplient et recouvrent Tooru : les coups sont déviés.', 'info', { uid: c.self.uid });
  },
  description: `Les insectes se multiplient et le recouvrent. 2 pièces contondantes. Ensuite : +${H.s2Hive} Nid, ${H.s2Protect} Protection (prochain tour) et −${H.s2Deflect * 100} % de dégâts subis jusqu'à la fin du prochain tour.`,
};
const s3: SkillDef = {
  id: 'th_s3', name: 'Hornet Nest', slot: 's3', sin: 'sloth', kind: 'attack', damageType: 'pierce',
  basePower: 5, coinPower: 4, target: 'all', allAtOnce: true,
  coins: [
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', H.s3Bleed, H.s3BleedCount), headText: `${H.s3Bleed}/${H.s3BleedCount} Bleed.` },
    { onHit: (c) => c.addStatus(tgt(c), 'bleed', H.s3Bleed, H.s3BleedCount), headText: `${H.s3Bleed}/${H.s3BleedCount} Bleed.` },
  ],
  cost: { res: 'hive', amount: H.s3Cost }, costText: `${H.s3Cost} Nid`, conditionText: `${H.s3Cost} Nid.`,
  description: `Le nid où il a grandi, 17 ans durant, se déverse : un essaim sur TOUS les ennemis, 2 pièces perforantes chacun, ${H.s3Bleed}/${H.s3BleedCount} Bleed par pièce qui touche. Coûte ${H.s3Cost} Nid.`,
};
const ex: SkillDef = {
  id: 'th_ex', name: 'Locacaca 6251', slot: 'ex', sin: 'sloth', kind: 'attack', damageType: 'blunt',
  basePower: 0, coinPower: 0, target: 'self', unclashable: true, coins: [],
  available: (u) => !n(u, 'loca'), conditionText: 'Une fois par combat.',
  description: `Il mange le fruit : soigne ${TT.locacacaHeal * 100} % des PV max et ${H.exProtect} Protection (prochain tour). Mais l'Échange Équivalent suit : ${TT.exchangeDelay} tours plus tard, il perd ${TT.exchangePct * 100} % de ses PV max (peut le tuer). Une seule fois par combat (partagé avec le sursis automatique).`,
  onUse(c) {
    const u = c.self;
    u.flags['loca'] = 1; u.flags['exch'] = TT.exchangeDelay;
    c.heal(u, Math.round(u.maxHp * TT.locacacaHeal));
    c.addStatus(u, 'protection', H.exProtect, 0, { next: true });
    c.log('Tooru croque le Locacaca : ses blessures se referment… mais le prix sera exigé.', 'ultimate', { uid: u.uid });
  },
};
const def: SkillDef = {
  id: 'th_def', name: 'Satoru Akefu', slot: 'def', sin: 'sloth', kind: 'evade', damageType: 'blunt',
  basePower: 3, coinPower: 4, target: 'self', coins: [{}], conditionText: 'Défense.',
  description: `Le sourire du Dr Akefu : il n'est qu'un honnête médecin. Parade réussie : +${H.defHive} Nid et l'agresseur est piqué (${H.defBleed}/${H.defBleedCount} Bleed).`,
  onClashWin(c) {
    const t = c.target;
    if (t && t.alive) c.addStatus(t, 'bleed', H.defBleed, H.defBleedCount);
    c.addRes(c.self, 'hive', H.defHive);
  },
};

export const tooruh: CharacterDef = {
  id: 'tooruh', name: 'Tooru (Rock Human)', title: 'Satoru Akefu', franchise: 'JoJo (Part 8)', color: '#a88a55',
  source: "JoJo's Bizarre Adventure : JoJolion (adaptation)", official: false,
  description: "Le Rock Human sans son Stand : un vieillard de 87 ans et plus, prudent, affable en façade, qui se défend avec ses insectes de roche. Sans la Calamité, il doit gagner à la régulière.",
  hp: 210, speed: [2, 5], defense: 55, offense: 55, staggerThresholds: [50],
  res: { slash: 2, pierce: 1, blunt: 0.25 },
  sinRes: { wrath: 1.25, lust: 1, sloth: 0.75, gluttony: 1.5, gloom: 1, pride: 1.25, envy: 1 },
  skills: [s1, s2, s3, ex, def],
  resources: [
    { key: 'hive', label: 'Nid', max: H.hiveMax, initial: 0, color: '#a88a55', counter: true, desc: `Insectes de roche. +${H.hivePerTurn} par tour, +${H.hivePerHit} quand il est touché. ${H.s3Cost} : Hornet Nest.` },
  ],
  passives: [
    { id: 'rockhuman', icon: 'tooru_rock.webp', name: 'Rock Human', description: `Régénère ${TT.regenPct * 100} % de ses PV max à la fin de chaque tour.` },
    { id: 'bugs', icon: 'tooru_bugs.webp', name: 'Rock Insects', description: `Son Nid gagne +${H.hivePerTurn} par tour et +${H.hivePerHit} chaque fois qu'il est touché : les frelons grandissent à l'abri de sa peau.` },
    { id: 'safety', icon: 'tooru_safe.webp', name: 'Safety First', description: `Prudent : il commence le combat avec ${H.safetyProtect} Protection.` },
    { id: 'mango', icon: 'tooru_mango.webp', name: 'Mango Allergy', description: 'Allergique aux mangues : subit 50 % de dégâts en plus des attaques Gluttony.' },
    { id: 'loca', icon: 'tooru_loca.webp', name: 'Locacaca 6251', description: `Une fois par combat, un coup fatal le laisse à ${TT.locacacaHeal * 100} % de ses PV (il mange le fruit). ${TT.exchangeDelay} tours plus tard, l'Échange Équivalent lui retire ${TT.exchangePct * 100} % de ses PV max.` },
  ],
  notes: [
    'Sans Stand, pas de Calamité : ses dégâts viennent des Bleed et de son Nid.',
    'Araki : « il n\'est pas particulièrement fort en tant que méchant » : sa force, c\'est la prudence et la survie.',
  ],
  hooks: {
    onBattleStart(c) { c.addStatus(c.self, 'protection', H.safetyProtect, 0); },
    onTurnStart(c) { c.addRes(c.self, 'hive', H.hivePerTurn); },
    onDamaged(c) { c.addRes(c.self, 'hive', H.hivePerHit); },
    damageTakenMod(c) { return n(c.self, 'defl') > 0 ? -H.s2Deflect : 0; },
    onTurnEnd(c) {
      const u = c.self;
      if (u.hp > 0) c.heal(u, Math.round(u.maxHp * TT.regenPct));
      if (n(u, 'defl') > 0) u.flags['defl'] = n(u, 'defl') - 1;
      if (n(u, 'exch') > 0) {
        u.flags['exch'] = n(u, 'exch') - 1;
        if (n(u, 'exch') === 0) {
          c.log('Échange Équivalent : le prix de Locacaca est exigé.', 'ultimate', { uid: u.uid });
          c.damageFixed(u, Math.round(u.maxHp * TT.exchangePct), null, 'Échange Équivalent');
        }
      }
    },
    onLethal(c) {
      const u = c.self;
      if (n(u, 'loca')) return false;
      u.flags['loca'] = 1; u.flags['exch'] = TT.exchangeDelay;
      u.hp = Math.max(1, Math.round(u.maxHp * TT.locacacaHeal));
      c.log('Tooru mange un Locacaca : ses blessures se referment !', 'revive', { uid: u.uid });
      return true;
    },
  },
};

export const TOORUH_SKILLS: SkillDef[] = [s1, s2, s3, ex, def];
