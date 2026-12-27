import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';
import { getChar } from '../src/engine/registry';

const mk = (seed = 3) => createBattle([['erza', 'sonic'], ['rodion', 'goku']], seed);
const ez = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'erza')!;
const foe = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: ReturnType<typeof mk>) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
const sk = (id: string) => getChar('erza').skills.find((k) => k.id === id)!;

describe('Erza', () => {
  it('la Magie monte chaque tour', () => {
    let s = mk(); freeze(s); const m0 = ez(s).res['magic'];
    s = resolveTurn(s, [{ unit: ez(s).uid, skillId: 'ere_s1', target: foe(s).uid }]);
    expect(ez(s).res['magic']).toBeGreaterThan(m0);
  });
  it('Requip fait tourner les armures et remplace S2/S3', () => {
    let s = mk(); freeze(s); const u = ez(s);
    expect(sk('ere_hw2').available!(u, s)).toBe(false);
    s = resolveTurn(s, [{ unit: ez(s).uid, skillId: 'ere_def', target: null }]);
    expect(Number(ez(s).flags['armor'])).toBe(1);
    expect(sk('ere_hw2').available!(ez(s), s)).toBe(true);
    expect(sk('ere_s2').available!(ez(s), s)).toBe(false);
    for (let k = 0; k < 3; k++) s = resolveTurn(s, [{ unit: ez(s).uid, skillId: 'ere_def', target: null }]);
    expect(Number(ez(s).flags['armor'])).toBe(0);
  });
  it('Blumenblatt touche tous les ennemis', () => {
    let s = mk(); s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
    ez(s).flags['armor'] = 1; ez(s).res['magic'] = 60;
    const before = s.units.filter((u) => u.team === 1).map((u) => u.hp);
    s = resolveTurn(s, [{ unit: ez(s).uid, skillId: 'ere_hw3', target: foe(s).uid }]);
    const after = s.units.filter((u) => u.team === 1).map((u) => u.hp);
    expect(after.every((h, i) => h < before[i])).toBe(true);
  });
  it('Purgatory Armor : coûte la Magie et des PV, repasse en Chevalier', () => {
    let s = mk(); freeze(s); ez(s).res['magic'] = 100; ez(s).flags['armor'] = 2; const hp0 = ez(s).hp;
    s = resolveTurn(s, [{ unit: ez(s).uid, skillId: 'ere_ex', target: foe(s).uid }]);
    expect(Number(ez(s).flags['armor'])).toBe(0);
    expect(ez(s).hp).toBeLessThan(hp0);
    expect(ez(s).res['magic']).toBeLessThan(100);
  });
});
