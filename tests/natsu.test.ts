import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = (seed = 4) => createBattle([['natsu', 'sonic'], ['surtr', 'goku']], seed);
const na = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'natsu')!;

describe('Natsu', () => {
  it('est immunisé au Burn', () => {
    let s = mk(); const n = na(s);
    n.hp = n.maxHp = 9999;
    s = resolveTurn(s, [{ unit: s.units.find((u) => u.charId === 'surtr')!.uid, skillId: 'surtr_s1', target: n.uid }]);
    expect(na(s).statuses['burn']).toBeUndefined();
  });
  it('ses coups infligent du Burn', () => {
    let s = mk(); const foe = s.units.find((u) => u.charId === 'goku')!;
    foe.hp = foe.maxHp = 9999; s.units.filter((u) => u.team === 1).forEach((u) => { u.staggered = true; u.staggerLeft = 3; });
    s = resolveTurn(s, [{ unit: na(s).uid, skillId: 'natsu_s2', target: foe.uid }]);
    expect(s.units.find((u) => u.uid === foe.uid)!.statuses['burn']).toBeTruthy();
  });
});

describe('Natsu — consommation de Flame', () => {
  it('Flame Elbow consomme réellement 3 Flame', () => {
    let s = mk(); const foe = s.units.find((u) => u.charId === 'goku')!;
    foe.hp = foe.maxHp = 9999; s.units.filter((u) => u.team === 1).forEach((u) => { u.staggered = true; u.staggerLeft = 3; });
    na(s).res['flame'] = 5; foe.statuses['burn'] = { potency: 3, count: 3 };
    s = resolveTurn(s, [{ unit: na(s).uid, skillId: 'natsu_s3', target: foe.uid }]);
    expect(na(s).res['flame']).toBeLessThanOrEqual(3);
  });
});
