import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = (seed = 4) => createBattle([['kiwi', 'sonic'], ['rodion', 'goku']], seed);
const kw = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'kiwi')!;

describe('Kiwi Araga', () => {
  it('tour 1 : pas de transformation, allié à +100 % de dégâts', () => {
    const s = mk();
    expect(kw(s).flags['uniform']).toBeFalsy();
    const ally = s.units.find((u) => u.charId === 'sonic')!;
    expect(ally.statuses['damage_up']?.potency).toBe(10);
  });
  it('tour 2 : elle se transforme', () => {
    let s = mk(); s.units.forEach((u) => { if (u.team === 1) { u.hp = u.maxHp = 9999; u.staggered = true; u.staggerLeft = 5; } });
    s = resolveTurn(s, []);
    expect(kw(s).flags['uniform']).toBe(true);
  });
  it('Assist Defense : l\'attaque visant l\'allié est redirigée sur Kiwi et réduite de 50 %', () => {
    let s = mk(); const k = kw(s); const ally = s.units.find((u) => u.charId === 'sonic')!; const foe = s.units.find((u) => u.charId === 'rodion')!;
    k.hp = k.maxHp = 9999; ally.hp = ally.maxHp = 9999; ally.staggered = true; ally.staggerLeft = 3;
    s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s1', target: ally.uid }]);
    expect(s.events.some((e) => /AGGRO/.test(e.text))).toBe(true);
    expect(kw(s).hp).toBeLessThan(9999);
    expect(s.units.find((u) => u.uid === ally.uid)!.hp).toBe(9999);
  });
});
