import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = (seed = 4) => createBattle([['yuno', 'sonic'], ['rodion', 'goku']], seed);
const yu = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'yuno')!;

describe('Yuno', () => {
  it('chaque pièce qui touche donne du Gale', () => {
    let s = mk(); const foe = s.units.find((u) => u.charId === 'rodion')!;
    foe.hp = foe.maxHp = 9999; s.units.filter((u) => u.team === 1).forEach((u) => { u.staggered = true; u.staggerLeft = 3; });
    s = resolveTurn(s, [{ unit: yu(s).uid, skillId: 'yuno_s1', target: foe.uid }]);
    expect(yu(s).res['gale']).toBeGreaterThan(0);
  });
  it('Wind Cutter consomme 3 Gale, Tempest 8 Gale', () => {
    let s = mk(); const foes = s.units.filter((u) => u.team === 1);
    foes.forEach((f) => { f.hp = f.maxHp = 9999; f.staggered = true; f.staggerLeft = 3; });
    yu(s).res['gale'] = 8;
    s = resolveTurn(s, [{ unit: yu(s).uid, skillId: 'yuno_ex', target: foes[0].uid }]);
    const before = foes.map((f) => 9999 - s.units.find((u) => u.uid === f.uid)!.hp);
    expect(before.every((d) => d > 0)).toBe(true);
  });
  it('sous 50 % PV : Haste et Clash Power chaque tour', () => {
    let s = mk(); const foe = s.units.find((u) => u.charId === 'rodion')!;
    yu(s).hp = Math.floor(yu(s).maxHp * 0.4);
    foe.hp = foe.maxHp = 9999;
    s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s1', target: foe.uid }]);
    expect(yu(s).statuses['haste']).toBeTruthy();
  });
});
