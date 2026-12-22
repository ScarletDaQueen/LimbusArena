import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

describe('Uryu', () => {
  it('gagne du Reishi chaque tour et le dépense sur Seele Schneider', () => {
    let s = createBattle([['uryu', 'sonic'], ['rodion', 'goku']], 4);
    const u = () => s.units.find((x) => x.charId === 'uryu')!;
    const foe = s.units.find((x) => x.charId === 'goku')!;
    foe.hp = foe.maxHp = 9999; s.units.filter((x) => x.team === 1).forEach((x) => { x.staggered = true; x.staggerLeft = 5; });
    expect(u().res['reishi']).toBe(1);
    u().res['reishi'] = 6;
    s = resolveTurn(s, [{ unit: u().uid, skillId: 'uryu_s3', target: foe.uid }]);
    expect(u().res['reishi']).toBeLessThanOrEqual(4);
    expect(s.units.find((x) => x.uid === foe.uid)!.hp).toBeLessThan(9999);
  });
});
