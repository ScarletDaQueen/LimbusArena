import { describe, expect, it } from 'vitest';
import {
  CONFIG, addStatusRaw, createBattle, flipCoin, headChance, resolveClash, buildRuntime, getSkillDef, resolveTurn, endTurn, startTurn,
  getStatusDef, makeCtx, damageFixed,
} from '../src/engine';
import type { BattleState } from '../src/engine';
import { dummy, mkSkill } from './helpers';

const act = (s: BattleState, uid: string, skillId: string, target: string | null) => ({ unit: uid, skillId, target });

describe('Sanity et probabilité de Head', () => {
  it('Head = 50 % + Sanity, bornée à [-45, +45]', () => {
    expect(headChance(-45)).toBeCloseTo(0.05);
    expect(headChance(-30)).toBeCloseTo(0.2);
    expect(headChance(0)).toBeCloseTo(0.5);
    expect(headChance(20)).toBeCloseTo(0.7);
    expect(headChance(45)).toBeCloseTo(0.95);
    expect(headChance(200)).toBeCloseTo(0.95);
    expect(headChance(-200)).toBeCloseTo(0.05);
  });
  it('la fréquence observée suit la formule', () => {
    const id = dummy([mkSkill('a')]);
    const s = createBattle([[id], [id]], 42);
    s.units[0].sp = 20;
    let h = 0;
    for (let i = 0; i < 20000; i++) if (flipCoin(s, s.units[0])) h++;
    expect(h / 20000).toBeGreaterThan(0.67);
    expect(h / 20000).toBeLessThan(0.73);
  });
  it('la Sanity reste dans [-45, +45]', () => {
    const id = dummy([mkSkill('a')]);
    const s = createBattle([[id], [id]], 1);
    const c = makeCtx(s, s.units[0]);
    c.changeSp(s.units[0], 999);
    expect(s.units[0].sp).toBe(CONFIG.SP_MAX);
    c.changeSp(s.units[0], -999);
    expect(s.units[0].sp).toBe(CONFIG.SP_MIN);
  });
});

describe('Pièces positives et négatives', () => {
  const powers = (cp: number) => {
    const set = new Set<number>();
    for (let seed = 1; seed < 60; seed++) {
      const id = dummy([mkSkill('a', { basePower: 10, coinPower: cp, coins: [{}] })]);
      const s = createBattle([[id], [id]], seed);
      const r = resolveTurn(s, [act(s, 'p0-0', 'a', 'p1-0')]);
      for (const e of r.history) if (e.kind === 'coin' && e.data?.uid === 'p0-0') set.add(e.data.power as number);
    }
    return [...set].sort((a, b) => a - b);
  };
  it('Coin Power positif : Head ajoute, Tails n’ajoute pas', () => expect(powers(5)).toEqual([10, 15]));
  it('Coin Power négatif : Head retire de la puissance', () => expect(powers(-3)).toEqual([7, 10]));
});

describe('Clash', () => {
  const setup = (a: Partial<Parameters<typeof mkSkill>[1]>, b: Partial<Parameters<typeof mkSkill>[1]>) => {
    const ia = dummy([mkSkill('a', a)]);
    const ib = dummy([mkSkill('b', b)]);
    const s = createBattle([[ia], [ib]], 7);
    const A = s.units[0], B = s.units[1];
    const ra = buildRuntime(s, A, getSkillDef(A, 'a'), B);
    const rb = buildRuntime(s, B, getSkillDef(B, 'b'), A);
    return { s, A, B, ra, rb };
  };
  it('la puissance la plus faible perd une pièce à chaque échange jusqu’à épuisement', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 20, coins: [{}, {}, {}] }, { basePower: 5, coins: [{}, {}] });
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('a');
    expect(rb.coins.length).toBe(0);
    expect(ra.coins.length).toBe(3);
  });
  it('une égalité ne casse aucune pièce', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 10, coins: [{}, {}] }, { basePower: 10, coins: [{}, {}] });
    resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    const rounds = s.events.filter((e) => e.kind === 'clashRound');
    expect(rounds.length).toBeGreaterThanOrEqual(CONFIG.CLASH_TIE_REROLL_MAX);
    // les premiers échanges sont des égalités sans perte
    expect(rounds[0].data?.tie).toBe(true);
    expect(rounds[0].data?.aCoins).toBe(2);
    expect(rounds[0].data?.bCoins).toBe(2);
  });
  it('Unbreakable : ne se brise pas, reste clashable et son Coin Power est figé à 1', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 1, coins: [{}, { unbreakable: true }] }, { basePower: 30, coins: [{}, {}] });
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('b');
    expect(ra.coins.length).toBe(1); // la pièce normale est cassée, l'Unbreakable survit
    expect(ra.coins[0].unbreakable).toBe(true);
    expect(ra.coins[0].fixedPower).toBe(1);
    expect(rb.coins.length).toBe(2);
  });
  it('seules des pièces Unbreakable : chacune clashe une fois (comme une normale), puis elles attaquent quand même avec Coin Power 1', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 1, coins: [{ unbreakable: true }, { unbreakable: true }] }, { basePower: 30, coins: [{}, {}] });
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('b');
    expect(ra.coins.length).toBe(2);
    expect(s.events.filter((e) => e.kind === 'clashRound').length).toBe(2);
    expect(ra.coins.every((c) => c.fixedPower === 1)).toBe(true);
  });
  it('Unbreakable : la pièce normale en dernier est cassée, l’Unbreakable placée avant reste (ordre indifférent)', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 1, coins: [{ unbreakable: true }, {}, {}] }, { basePower: 30, coins: [{}, {}] });
    resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(ra.coins.length).toBe(1);
    expect(ra.coins[0].unbreakable).toBe(true);
    expect(rb.coins.length).toBe(2); // le gagnant garde toutes ses pièces
    expect(rb.coins.every((c) => c.fixedPower === undefined)).toBe(true);
  });
  it('Unbreakable du GAGNANT : garde sa vraie puissance, rien n’est figé', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 30, coins: [{ unbreakable: true }, { unbreakable: true }] }, { basePower: 1, coins: [{}, {}] });
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('a');
    expect(rb.coins.length).toBe(0);
    expect(ra.coins.every((c) => c.fixedPower === undefined)).toBe(true);
  });
  it('un camp 100 % Unbreakable qui gagne continue d’écraser les pièces adverses jusqu’à la dernière', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 30, coins: [{ unbreakable: true }] }, { basePower: 1, coins: [{}, {}, {}] });
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('a');
    expect(rb.coins.length).toBe(0);
    expect(s.events.filter((e) => e.kind === 'clashRound').length).toBe(3);
  });
  it('la dernière pièce cassable est brisée en premier', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 1, coins: [{}, {}, {}] }, { basePower: 30, coins: [{}, {}, {}] });
    void rb;
    ra.coins[0].power = 11; ra.coins[1].power = 22; ra.coins[2].power = 33;
    const idxs = ra.coins.map((c) => c.index);
    resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(idxs).toEqual([0, 1, 2]);
    expect(ra.coins.length).toBe(0);
  });
  it('le clash s’arrête dès que l’un des deux est mort ou Stagger', () => {
    const { s, A, B, ra, rb } = setup({ basePower: 1, coins: [{}, {}, {}] }, { basePower: 30, coins: [{}, {}, {}] });
    A.staggered = true;
    const r = resolveClash(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(s.events.filter((e) => e.kind === 'clashRound').length).toBe(0);
    expect(r.winner).toBe('b');
    expect(ra.coins.length).toBe(3);
  });
  it('une compétence Unclashable ne déclenche pas de clash', () => {
    const ia = dummy([mkSkill('a', { unclashable: true })]);
    const ib = dummy([mkSkill('b')]);
    const s = createBattle([[ia], [ib]], 3);
    const r = resolveTurn(s, [act(s, 'p0-0', 'a', 'p1-0'), act(s, 'p1-0', 'b', 'p0-0')]);
    expect(r.history.some((e) => e.kind === 'clash')).toBe(false);
  });
  it('les bonus de Clash Power ne changent pas les dégâts', () => {
    const { s, A, B, ra } = setup({ basePower: 10 }, { basePower: 10 });
    const before = ra.finalPower;
    ra.clashPower += 50;
    expect(ra.finalPower).toBe(before);
    void s; void A; void B;
  });
});

describe('Statuts : Potency / Count / durée', () => {
  const mk = () => {
    const id = dummy([mkSkill('a')]);
    const s = createBattle([[id], [id]], 5);
    return { s, u: s.units[0] };
  };
  it('accumule la Potency et le Count séparément avec plafonds', () => {
    const { s, u } = mk();
    addStatusRaw(s, u, 'bleed', 3, 2);
    addStatusRaw(s, u, 'bleed', 2, 4);
    expect(u.statuses['bleed']).toEqual({ potency: 5, count: 6 });
    addStatusRaw(s, u, 'haste', 50, 0);
    expect(u.statuses['haste'].potency).toBe(getStatusDef('haste')!.maxPotency);
  });
  it('Burn inflige Potency en fin de tour puis son Count diminue ; il disparaît à 0', () => {
    const { s, u } = mk();
    addStatusRaw(s, u, 'burn', 4, 3);
    const hp = u.hp;
    endTurn(s);
    expect(u.hp).toBe(hp - 4);
    expect(u.statuses['burn'].count).toBe(CONFIG.BURN_DECAY(3));
    for (let i = 0; i < 6; i++) endTurn(s);
    expect(u.statuses['burn']).toBeUndefined();
  });
  it('Haste/Bind ne durent qu’un tour', () => {
    const { s, u } = mk();
    addStatusRaw(s, u, 'haste', 3);
    expect(u.statuses['haste']).toBeDefined();
    endTurn(s);
    expect(u.statuses['haste']).toBeUndefined();
  });
  it('un statut « prochain tour » ne s’applique qu’au tour suivant', () => {
    const { s, u } = mk();
    addStatusRaw(s, u, 'haste', 4, 0, { next: true });
    expect(u.statuses['haste']).toBeUndefined();
    endTurn(s);
    startTurn(s);
    expect(u.statuses['haste']?.potency).toBe(4);
  });
  it('Bleed : dégâts fixes au lancer d’une pièce puis Count -1', () => {
    const ia = dummy([mkSkill('a', { basePower: 10, coins: [{}, {}] })], { speed: [9, 9] });
    const ib = dummy([mkSkill('b', { kind: 'evade', coins: [{}] })]);
    const s = createBattle([[ia], [ib]], 9);
    addStatusRaw(s, s.units[0], 'bleed', 7, 5);
    const hp0 = s.units[0].hp;
    const r = resolveTurn(s, [act(s, 'p0-0', 'a', 'p1-0')]);
    // l'esquive adverse ne fait pas de dégâts ; Bleed s'est déclenché sur les pièces lancées
    expect(r.units[0].hp).toBeLessThan(hp0);
    expect((r.units[0].statuses['bleed']?.count ?? 0)).toBeLessThan(5);
  });
  it('Fragile augmente les dégâts, Protection les réduit', () => {
    const id = dummy([mkSkill('a', { coins: [{}], basePower: 30 })], { speed: [9, 9] });
    const dmgOf = (status?: string) => {
      const s = createBattle([[id], [id]], 11);
      if (status) addStatusRaw(s, s.units[1], status, 3);
      const r = resolveTurn(s, [act(s, 'p0-0', 'a', 'p1-0')]);
      return 1000 - r.units[1].hp;
    };
    const normal = dmgOf();
    expect(dmgOf('fragile')).toBeGreaterThan(normal);
    expect(dmgOf('protection')).toBeLessThan(normal);
  });
  it('Shield absorbe les dégâts avant les PV', () => {
    const id = dummy([mkSkill('a')]);
    const s = createBattle([[id], [id]], 2);
    const u = s.units[1];
    addStatusRaw(s, u, 'shield', 50);
    damageFixed(s, u, 30, null, 'test');
    expect(u.hp).toBe(1000);
    damageFixed(s, u, 40, null, 'test');
    expect(u.hp).toBe(980); // 50 de Shield absorbent 30 puis 20 ; 20 passent aux PV
  });
});

describe('Résolution de tour', () => {
  it('l’ordre suit la Speed et le Stagger empêche d’agir', () => {
    const fast = dummy([mkSkill('a', { coins: [{}] })], { speed: [9, 9] });
    const slow = dummy([mkSkill('b', { coins: [{}] })], { speed: [1, 1] });
    const s = createBattle([[fast], [slow]], 4);
    expect(s.units[0].speed).toBeGreaterThan(s.units[1].speed);
    s.units[1].staggered = true;
    s.units[1].staggerLeft = 2;
    const r = resolveTurn(s, [act(s, 'p0-0', 'a', 'p1-0'), act(s, 'p1-0', 'b', 'p0-0')]);
    expect(r.units[0].hp).toBe(1000);
  });
});

import { enkAccrued, expToNext, levelInfo } from '../src/data/levels';
describe('niveaux et Enkephalin', () => {
  it('courbe d’EXP : 10, 20 puis ×1,25', () => {
    expect([1, 2, 3, 4, 5].map(expToNext)).toEqual([10, 20, 25, 31, 39]);
  });
  it('niveau depuis l’EXP total', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 10 });
    expect(levelInfo(10)).toMatchObject({ level: 2, into: 0, need: 20 });
    expect(levelInfo(29)).toMatchObject({ level: 2, into: 19 });
    expect(levelInfo(30)).toMatchObject({ level: 3, into: 0, need: 25 });
    expect(levelInfo(5 * 2)).toMatchObject({ level: 2 });
  });
  it('Enkephalin : 1 toutes les 5 minutes', () => {
    const t = Date.UTC(2026, 0, 1);
    expect(enkAccrued(t, t + 4 * 60000)).toBe(0);
    expect(enkAccrued(t, t + 5 * 60000)).toBe(1);
    expect(enkAccrued(t, t + 61 * 60000)).toBe(12);
  });
});

import { enkInfo, enkMax } from '../src/data/levels';
describe('Enkephalin : capacité et modules', () => {
  const t0 = Date.UTC(2026, 0, 1);
  const P = (exp: number, enk: number, minAgo: number) => ({ exp, enk, enk_at: new Date(t0 - minAgo * 60000).toISOString(), enk_modules: 0 });
  it('capacité 130 + 1 par niveau', () => { expect([1, 2, 3, 4].map(enkMax)).toEqual([130, 131, 132, 133]); });
  it('régénération plafonnée', () => {
    expect(enkInfo(P(0, 85, 12), t0)).toMatchObject({ enk: 87, max: 130, full: false });
    expect(enkInfo(P(0, 128, 600), t0)).toMatchObject({ enk: 130, full: true });
    expect(enkInfo(P(10, 130, 600), t0)).toMatchObject({ max: 131, enk: 131 });
  });
  it('compte à rebours avant le prochain', () => {
    expect(enkInfo(P(0, 10, 2), t0).nextMs).toBe(3 * 60000);
    expect(enkInfo(P(0, 130, 0), t0).nextMs).toBe(0);
  });
  it('modules fabricables', () => { expect(enkInfo(P(0, 85, 0), t0).craftable).toBe(4); expect(enkInfo(P(0, 19, 0), t0).craftable).toBe(0); });
});

import { resolveDodge } from '../src/engine';
describe('Esquive « dodge » (Precognition de Rodion)', () => {
  const mk = (atk: Partial<Parameters<typeof mkSkill>[1]>, ev: Partial<Parameters<typeof mkSkill>[1]>, seed = 7) => {
    const ia = dummy([mkSkill('a', atk)]);
    const ib = dummy([mkSkill('b', { kind: 'evade', target: 'self', coins: [{}], ...ev })]);
    const s = createBattle([[ia], [ib]], seed);
    const A = s.units[0], B = s.units[1];
    const ra = buildRuntime(s, A, getSkillDef(A, 'a'), B);
    const rb = buildRuntime(s, B, getSkillDef(B, 'b'), null);
    return { s, A, B, ra, rb };
  };
  it('esquive plus forte : chaque pièce adverse est effacée, y compris Unbreakable, et l’esquive reste intacte', () => {
    const { s, A, B, ra, rb } = mk({ basePower: 10, coinPower: 0, coins: [{}, { unbreakable: true }, {}] }, { basePower: 18, coinPower: 0 });
    const r = resolveDodge(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('b');
    expect(ra.coins.length).toBe(0);
    expect(rb.coins.length).toBe(1);
    const rounds = s.events.filter((e) => e.kind === 'clashRound');
    expect(rounds.length).toBe(3); // une comparaison par pièce, la pièce de l’esquive est relancée à chaque fois
  });
  it('esquive plus faible : elle est brisée dès le premier échange et toutes les pièces adverses touchent', () => {
    const { s, A, B, ra, rb } = mk({ basePower: 10, coinPower: 0, coins: [{}, {}] }, { basePower: 4, coinPower: 0 });
    const r = resolveDodge(s, { u: A, rt: ra }, { u: B, rt: rb });
    expect(r.winner).toBe('a');
    expect(ra.coins.length).toBe(2);
    expect(rb.coins.length).toBe(0);
  });
  it('mélange : des pièces effacées puis, au premier jet raté, l’esquive est brisée (jamais de reprise après)', () => {
    let broke = 0, all = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { s, A, B, ra, rb } = mk({ basePower: 10, coinPower: 20, coins: [{}, {}, {}, {}] }, { basePower: 18, coinPower: 0 }, seed);
      const r = resolveDodge(s, { u: A, rt: ra }, { u: B, rt: rb });
      const seq = s.events.filter((e) => e.kind === 'clashRound' && !e.data?.tie).map((e) => e.data?.loser);
      const bi = seq.indexOf('b');
      if (r.winner === 'a') { broke++; expect(bi).toBe(seq.length - 1); expect(rb.coins.length).toBe(0); expect(ra.coins.length).toBe(4 - (seq.length - 1)); }
      else { all++; expect(bi).toBe(-1); expect(ra.coins.length).toBe(0); expect(rb.coins.length).toBe(1); }
    }
    expect(broke).toBeGreaterThan(0); expect(all).toBeGreaterThan(0);
  });
});
