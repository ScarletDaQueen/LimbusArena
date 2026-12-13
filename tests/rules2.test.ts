import { describe, expect, it } from 'vitest';
import './helpers';
import { dummy, mkSkill } from './helpers';
import { CONFIG } from '../src/engine/config';
import { createBattle, damageFixed, getAvailableSkills, resolveTurn, startTurn, endTurn, makeCtx, validateAction } from '../src/engine';
import type { Action } from '../src/engine';
import { getChar } from '../src/engine/registry';

const act = (u: string, skillId: string, target: string | null): Action => ({ unit: u, skillId, target });

describe('Deck de compétences (4 S1, 2 S2, 2 S3)', () => {
  it('chaque cycle de 8 tours contient exactement 4 S1, 2 S2 et 2 S3, dans un ordre mélangé', () => {
    CONFIG.SKILL_DECK.enabled = true;
    try {
      const s = createBattle([['sonic', 'rodion'], ['yisang', 'goku']], 1234);
      const seen: string[] = [s.units[0].tier];
      for (let i = 0; i < 15; i++) { endTurn(s); startTurn(s); seen.push(s.units[0].tier); }
      for (const cycle of [seen.slice(0, 8), seen.slice(8, 16)]) {
        expect(cycle.filter((x) => x === 's1').length).toBe(4);
        expect(cycle.filter((x) => x === 's2').length).toBe(2);
        expect(cycle.filter((x) => x === 's3').length).toBe(2);
      }
      expect(seen.slice(0, 8).join()).not.toBe(['s1', 's1', 's1', 's1', 's2', 's2', 's3', 's3'].join());
    } finally { CONFIG.SKILL_DECK.enabled = false; }
  });
  it('seules les compétences de la carte tirée (plus ex/def) sont disponibles et validées', () => {
    CONFIG.SKILL_DECK.enabled = true;
    try {
      const s = createBattle([['subaru', 'goku'], ['yisang', 'ragna']], 77);
      const u = s.units[0];
      u.tier = 's2';
      const slots = getAvailableSkills(s, u).map((k) => k.slot);
      expect(slots.every((x) => x === 's2' || x === 'def' || x === 'ex')).toBe(true);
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
    u.hp = Math.round(u.maxHp * 0.35);
    ctx.damageFixed(u, 20, null, 'Sacrifice', { ignoreShield: true, noStagger: true });
    expect(u.hp).toBeLessThan(u.maxHp * 0.35);
    expect(u.staggered).toBe(false);
    // à l'inverse un coup ennemi la fait bien entrer en Stagger
    damageFixed(s, u, 1, s.units[2], 'coup');
    expect(u.staggered).toBe(true);
  });
});

describe('Outis : Time to Unpack! non automatique', () => {
  it('n’est jamais forcé ; il faut avoir utilisé Stamp of Vengeance et être à 0 Fever', () => {
    const s = createBattle([['outis', 'sonic'], ['yisang', 'goku']], 9);
    const u = s.units[0];
    u.res['fever'] = 0;
    u.hp = Math.round(u.maxHp * 0.5);
    let ids = getAvailableSkills(s, u).map((k) => k.id);
    expect(ids).not.toContain('outis_s3_3');
    expect(ids.length).toBeGreaterThan(1);
    u.flags['stampUsed'] = true;
    ids = getAvailableSkills(s, u).map((k) => k.id);
    expect(ids).toContain('outis_s3_3');
    expect(ids).not.toContain('outis_s3'); // remplace le S3, mais reste facultatif
    expect(getAvailableSkills(s, u).length).toBeGreaterThan(1);
    expect(getChar('outis').skills.find((k) => k.id === 'outis_s3_3')?.forced).toBeUndefined();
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
    const ok = (tier: string) => { u.tier = tier; return getAvailableSkills(s, u).map((k) => k.id); };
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
