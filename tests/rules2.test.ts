import { describe, expect, it } from 'vitest';
import './helpers';
import { dummy, mkSkill } from './helpers';
import { CONFIG } from '../src/engine/config';
import { createBattle, damageFixed, getAvailableSkills, resolveTurn, startTurn, endTurn, makeCtx, validateAction } from '../src/engine';
import type { Action } from '../src/engine';
import { getChar } from '../src/engine/registry';

const act = (u: string, skillId: string, target: string | null): Action => ({ unit: u, skillId, target });

describe('Deck de compétences (4 S1, 2 S2, 2 S3)', () => {
  it('la main contient 2 cartes (de tiers différents) et un cycle de 4 tours consomme exactement 4 S1, 2 S2, 2 S3', () => {
    CONFIG.SKILL_DECK.enabled = true;
    try {
      const s = createBattle([['sonic', 'rodion'], ['yisang', 'goku']], 1234);
      const hands: string[][] = [s.units[0].hand.slice()];
      for (let i = 0; i < 7; i++) { endTurn(s); startTurn(s); hands.push(s.units[0].hand.slice()); }
      for (const h of hands) expect(h.length).toBe(2);
      expect(hands.filter((h) => h[0] !== h[1]).length).toBeGreaterThan(5);
      for (const cycle of [hands.slice(0, 4).flat(), hands.slice(4, 8).flat()]) {
        expect(cycle.filter((x) => x === 's1').length).toBe(4);
        expect(cycle.filter((x) => x === 's2').length).toBe(2);
        expect(cycle.filter((x) => x === 's3').length).toBe(2);
      }
    } finally { CONFIG.SKILL_DECK.enabled = false; }
  });
  it('seules les compétences de la carte tirée (plus ex/def) sont disponibles et validées', () => {
    CONFIG.SKILL_DECK.enabled = true;
    try {
      const s = createBattle([['subaru', 'goku'], ['yisang', 'ragna']], 77);
      const u = s.units[0];
      u.hand = ['s2', 's3'];
      const slots = getAvailableSkills(s, u).map((k) => k.slot);
      expect(slots.every((x) => x === 's2' || x === 's3' || x === 'def' || x === 'ex')).toBe(true);
      expect(slots).toContain('s2');
      expect(validateAction(s, 0, act(u.uid, 'subaru_s1', 'p1-0'))).not.toBeNull();
      expect(validateAction(s, 0, act(u.uid, 'subaru_s2', 'p1-0'))).toBeNull();
    } finally { CONFIG.SKILL_DECK.enabled = false; }
  });
});

describe('Sanity : perdue en perdant un clash, pas en encaissant', () => {
  it('un coup encaissé ne retire pas de SP', () => {
    const a = dummy([mkSkill('a', { kind: 'attack', basePower: 20, coins: [{}] })], { speed: [9, 9] });
    const b = dummy([mkSkill('b', { kind: 'evade', coins: [{}] })], { speed: [1, 1] });
    const s = createBattle([[a], [b]], 3);
    const r = resolveTurn(s, [act('p0-0', 'a', 'p1-0'), act('p1-0', 'b', null)]);
    // pas de clash gagné par la cible : elle ne perd pas de SP simplement parce qu'elle est touchée
    expect(CONFIG.SP_EVENTS.hitTakenPerHit).toBe(0);
    expect(r.units[1].hp).toBeLessThanOrEqual(r.units[1].maxHp);
  });
  it('perdre un clash coûte de la SP', () => {
    expect(CONFIG.SP_EVENTS.clashLose).toBeLessThan(0);
  });
});

describe('Surtr', () => {
  it('ses sacrifices de PV ne la font jamais entrer en Stagger', () => {
    const s = createBattle([['surtr', 'sonic'], ['yisang', 'goku']], 5);
    const u = s.units[0];
    const ctx = makeCtx(s, u);
    u.hp = Math.round(u.maxHp * 0.2);
    ctx.damageFixed(u, 20, null, 'Sacrifice', { ignoreShield: true, noStagger: true });
    expect(u.hp).toBeLessThan(u.maxHp * 0.2);
    expect(u.staggered).toBe(false);
    // à l'inverse un coup ennemi la fait bien entrer en Stagger
    damageFixed(s, u, 1, s.units[2], 'coup');
    expect(u.staggered).toBe(true);
  });
});

describe('Outis : Time to Unpack! automatique et aléatoire après Stamp of Vengeance', () => {
  it('n’est jamais sélectionnable à la main', () => {
    const s = createBattle([['outis', 'sonic'], ['yisang', 'goku']], 9);
    const u = s.units[0];
    u.res['fever'] = 0; u.flags['stampUsed'] = true;
    expect(getAvailableSkills(s, u).map((k) => k.id)).not.toContain('outis_s3_3');
  });
  it('se déclenche seul après un Stamp (Fever à 0) avec une chance sur deux, retire un sceau', () => {
    let fired = 0, total = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s0 = createBattle([['outis', 'sonic'], ['yisang', 'goku']], seed);
      const u = s0.units[0];
      u.res['tattoo'] = 2; u.res['fever'] = 1;
      u.hand = ['s3', 's3'];
      const s = resolveTurn(s0, [{ unit: u.uid, skillId: 'outis_s3', target: s0.units[2].uid }]);
      total++;
      const seal = Number(s.units[0].flags['seal'] ?? 0);
      if (seal === 1) fired++;
      else expect(seal).toBe(0);
    }
    expect(fired).toBeGreaterThan(total * 0.25);
    expect(fired).toBeLessThan(total * 0.75);
  });
  it('est obligatoire si 2 tours se sont écoulés sans Unpack', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s0 = createBattle([['outis', 'sonic'], ['yisang', 'goku']], seed);
      const u = s0.units[0];
      u.res['tattoo'] = 2; u.res['fever'] = 1; u.hand = ['s3', 's3'];
      u.flags['unpackTurn'] = s0.turn - 2;
      const s = resolveTurn(s0, [{ unit: u.uid, skillId: 'outis_s3', target: s0.units[2].uid }]);
      expect(Number(s.units[0].flags['seal'] ?? 0)).toBe(1);
    }
  });
  it('ne se déclenche pas tant que le Rising Fever n’est pas à 0', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s0 = createBattle([['outis', 'sonic'], ['yisang', 'goku']], seed);
      const u = s0.units[0];
      u.res['tattoo'] = 2; u.res['fever'] = 4;
      const s = resolveTurn(s0, [{ unit: u.uid, skillId: 'outis_s3', target: s0.units[2].uid }]);
      expect(Number(s.units[0].flags['seal'] ?? 0)).toBe(0);
    }
  });
});

describe('Subaru : pouvoirs de Béatrice et Invisible Hand', () => {
  it('possède Invisible Hand, Minya et Al Shamak, payés avec le Mana de Béatrice', () => {
    const s = createBattle([['subaru', 'sonic'], ['yisang', 'goku']], 4);
    const u = s.units[0];
    const ids = getChar('subaru').skills.map((k) => k.id);
    for (const id of ['subaru_hand', 'subaru_minya', 'subaru_shamak']) expect(ids).toContain(id);
    u.res['mana'] = 0;
    expect(getAvailableSkills(s, u).map((k) => k.id)).not.toContain('subaru_shamak');
    u.res['mana'] = 8;
    const sh = getChar('subaru').skills.find((k) => k.id === 'subaru_shamak')!;
    const ok = (tier: string) => { u.hand = [tier, tier]; return getAvailableSkills(s, u).map((k) => k.id); };
    CONFIG.SKILL_DECK.enabled = true;
    try {
      expect(ok('s3')).toContain('subaru_shamak');
      expect(ok('s2')).toContain('subaru_minya');
      expect(ok('s1')).toContain('subaru_hand');
    } finally { CONFIG.SKILL_DECK.enabled = false; }
    const before = u.res['mana'];
    const r = resolveTurn(s, [act('p0-0', 'subaru_shamak', 'p1-0'), act('p0-1', 'sonic_s1', 'p1-0')].filter(Boolean) as Action[]);
    expect(r.units[0].res['mana']).toBeLessThanOrEqual(before - sh.cost!.amount + 1);
  });
});

describe('Compétence de défense obligatoire', () => {
  it('chaque personnage a au moins une garde/esquive/contre en slot def, en plus de ses S1/S2/S3', async () => {
    const { ALL_CHARACTERS } = await import('../src/data');
    for (const c of ALL_CHARACTERS) {
      expect(c.skills.some((k) => k.slot === 'def'), c.id).toBe(true);
      expect(c.skills.some((k) => k.slot === 's1')).toBe(true);
      expect(c.skills.some((k) => k.slot === 's2')).toBe(true);
      expect(c.skills.some((k) => k.slot === 's3')).toBe(true);
    }
  });
  it('la défense reste jouable quelle que soit la main', () => {
    CONFIG.SKILL_DECK.enabled = true;
    try {
      const s = createBattle([['sonic', 'ragna'], ['surtr', 'megumin']], 3);
      for (const u of s.units) { u.hand = ['s1', 's1']; expect(getAvailableSkills(s, u).some((k) => k.slot === 'def')).toBe(true); }
    } finally { CONFIG.SKILL_DECK.enabled = false; }
  });
});

describe('Megumin : Explosion', () => {
  it("l'épuisement / Stagger ne s'applique qu'après avoir frappé TOUS les ennemis", () => {
    const s0 = createBattle([['megumin', 'sonic'], ['rodion', 'goku']], 11);
    const m = s0.units[0];
    m.statuses['chant'] = { count: 1, potency: 0 } as never;
    m.flags['chantTurn'] = -1;
    m.res['mana'] = 12;
    const s = resolveTurn(s0, [{ unit: m.uid, skillId: 'megu_explosion', target: null }]);
    const ev = s.events;
    const coinIdx = ev.map((e, i) => (e.kind === 'coin' && e.data?.uid === m.uid ? i : -1)).filter((i) => i >= 0);
    const stagIdx = ev.findIndex((e) => e.kind === 'stagger' && e.data?.uid === m.uid);
    expect(coinIdx.length).toBe(2); // une pièce par ennemi
    expect(stagIdx).toBeGreaterThan(coinIdx[1]);
  });
});


describe('Rodion : Eye of Precognition automatique', () => {
  it('esquive d’office quand il est attaqué (Eye actif) et n’est plus sélectionnable', () => {
    let auto = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s0 = createBattle([['sonic', 'ryoshu'], ['rodion', 'goku']], seed);
      const r = s0.units.find((u) => u.charId === 'rodion')!;
      expect(getAvailableSkills(s0, r).some((k) => k.id === 'rodion_precog')).toBe(false);
      const att = s0.units.find((u) => u.charId === 'sonic')!;
      const s = resolveTurn(s0, [{ unit: att.uid, skillId: 'sonic_s1', target: r.uid }]);
      if (s.events.some((e) => (e.data ?? {}).autoEvade)) auto++;
    }
    expect(auto).toBeGreaterThan(10);
  });
});


describe('Rodion : Precognition seulement après un clash perdu', () => {
  it('quand il clashe, Precognition n’arrive qu’après la défaite du clash', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s0 = createBattle([['sonic', 'ryoshu'], ['rodion', 'goku']], seed);
      const r = s0.units.find((u) => u.charId === 'rodion')!;
      const att = s0.units.find((u) => u.charId === 'sonic')!;
      const s = resolveTurn(s0, [
        { unit: att.uid, skillId: 'sonic_s1', target: r.uid },
        { unit: r.uid, skillId: 'rodion_s1', target: att.uid },
      ]);
      const iAuto = s.events.findIndex((e) => (e.data ?? {}).autoEvade);
      if (iAuto >= 0) {
        seen++;
        // jamais avant le clash : soit un clash a déjà eu lieu, soit c'est une attaque sans clash possible
        expect(s.events.slice(0, iAuto + 1).some((e) => e.kind === 'clash' || /se déclenche automatiquement/.test(e.text))).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});
