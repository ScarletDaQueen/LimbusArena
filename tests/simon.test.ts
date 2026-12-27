import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';
import { getChar } from '../src/engine/registry';

const mk = (seed = 3) => createBattle([['simon', 'sonic'], ['rodion', 'goku']], seed);
const sm = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'simon')!;
const foe = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: ReturnType<typeof mk>) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });

describe('Simon', () => {
  it('la Spiral monte vite et sans limite', () => {
    let s = mk(); freeze(s);
    for (let i = 0; i < 8; i++) s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_s1', target: foe(s).uid }]);
    expect(sm(s).res['spiral']).toBeGreaterThan(150);
    sm(s).res['spiral'] = 50000; s = resolveTurn(s, []);
    expect(sm(s).res['spiral']).toBeGreaterThan(50000);
  });
  it('fusion Gurren Lagann à 100+ Spiral, upkeep 50, Détermination monte, fin faute de Spiral', () => {
    let s = mk(); freeze(s); sm(s).res['spiral'] = 300;
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_gl', target: null }]);
    expect(Number(sm(s).flags['gl'])).toBe(1);
    const before = sm(s).res['spiral'];
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_gs1', target: foe(s).uid }]);
    expect(sm(s).res['det']).toBeGreaterThan(0);
    expect(sm(s).res['spiral']).toBeLessThan(before + 100);
    sm(s).res['spiral'] = 0; sm(s).flags['gl'] = 1;
    s = resolveTurn(s, []);
    expect(sm(s).flags['gl']).toBeFalsy();
  });
  it('indisponible sans 100 Spiral', () => {
    const s = mk(); freeze(s); sm(s).res['spiral'] = 10;
    const s2 = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_gl', target: null }]);
    expect(Number(sm(s2).flags['gl'] ?? 0)).toBe(0);
  });
  it('Tengen Toppa à 500+, Digger à 1000+ : one-shot garanti puis retour en Gurren Lagann', () => {
    let s = mk(); freeze(s); sm(s).res['spiral'] = 700;
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_gl', target: null }]);
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_tt', target: null }]);
    expect(Number(sm(s).flags['tt'])).toBe(1);
    sm(s).res['spiral'] = 1500;
    s = resolveTurn(s, []);
    expect(Number(sm(s).flags['digger'])).toBe(1);
    expect(Number(sm(s).flags['gl'] ?? 0)).toBe(0);
    const f = foe(s); f.hp = f.maxHp = 99999; f.staggered = true; f.staggerLeft = 99;
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_core', target: foe(s).uid }]);
    expect(foe(s).alive).toBe(false);
    expect(Number(sm(s).flags['gl'])).toBe(1);
    expect(Number(sm(s).flags['digger'] ?? 0)).toBe(0);
  });
  it('Keep Digging : reste en Tengen Toppa', () => {
    let s = mk(); freeze(s); sm(s).res['spiral'] = 1500; sm(s).flags['digger'] = 1;
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_hold', target: null }]);
    expect(Number(sm(s).flags['tt'])).toBe(1);
    expect(Number(sm(s).flags['digger'] ?? 0)).toBe(0);
  });
  it('Giga Drill Breaker : une seule fois ; Galaxy Drill : retombe à 100 Spiral / 2 Détermination', () => {
    let s = mk(); freeze(s); sm(s).res['spiral'] = 900; sm(s).flags['gl'] = 1;
    s = resolveTurn(s, [{ unit: sm(s).uid, skillId: 'sim_gex', target: foe(s).uid }]);
    expect(Number(sm(s).flags['gdbUsed'])).toBe(1);
    sm(s).res['spiral'] = 900;
    const gex = getChar('simon').skills.find((k) => k.id === 'sim_gex')!;
    expect(gex.available!(sm(s), s)).toBe(false);
    let s3 = mk(); freeze(s3); sm(s3).res['spiral'] = 900; sm(s3).res['det'] = 30; sm(s3).flags['gl'] = 1; sm(s3).flags['tt'] = 1;
    s3 = resolveTurn(s3, [{ unit: sm(s3).uid, skillId: 'sim_tex', target: null }]);
    expect(sm(s3).res['spiral']).toBeLessThan(200);
    expect(sm(s3).res['det']).toBeLessThanOrEqual(3);
  });
});
