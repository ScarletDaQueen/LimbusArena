import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = () => createBattle([['josuke', 'sonic'], ['rodion', 'goku']], 4);
const jo = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'josuke')!;
const freeze = (s: ReturnType<typeof mk>) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 9999; u.staggered = true; u.staggerLeft = 5; });

describe('Josuke', () => {
  it('ses coups donnent du Dora', () => {
    const s0 = mk(); freeze(s0); const d = jo(s0).res['dora'];
    const foe = s0.units.find((u) => u.charId === 'goku')!;
    const s = resolveTurn(s0, [{ unit: jo(s0).uid, skillId: 'jos_s1', target: foe.uid }]);
    expect(jo(s).res['dora']).toBeGreaterThan(d);
  });
  it('Restoration soigne l\'allié, jamais Josuke', () => {
    const s0 = mk(); freeze(s0); const ally = s0.units.find((u) => u.charId === 'sonic' && u.team === 0)!;
    ally.hp = 10; jo(s0).hp = 50;
    const s = resolveTurn(s0, [{ unit: jo(s0).uid, skillId: 'jos_s33', target: null }]);
    expect(s.units.find((u) => u.uid === ally.uid)!.hp).toBeGreaterThan(10);
    expect(jo(s).hp).toBeLessThanOrEqual(50);
  });
  it('DORA DORA DORA consomme 5 Dora', () => {
    const s0 = mk(); freeze(s0); jo(s0).res['dora'] = 7;
    const foe = s0.units.find((u) => u.charId === 'goku')!;
    const s = resolveTurn(s0, [{ unit: jo(s0).uid, skillId: 'jos_s22', target: foe.uid }]);
    expect(jo(s).res['dora']).toBeLessThanOrEqual(3);
  });
});
