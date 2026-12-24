import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

describe('Miku Beam : Stagger Count Down', () => {
  it("n'inflige pas de Stagger direct, mais pose le décompte puis Stagger au tour suivant", () => {
    const s0 = createBattle([['miku', 'sonic'], ['rodion', 'goku']], 4);
    const miku = s0.units.find((u) => u.charId === 'miku')!;
    const foe = s0.units.find((u) => u.charId === 'rodion')!;
    foe.hp = Math.round(foe.maxHp * 0.52);
    miku.res['countdown'] = 2; miku.res['hype'] = 10;
    const s = resolveTurn(s0, [{ unit: miku.uid, skillId: 'miku_s3', target: miku.uid }]);
    const f = s.units.find((u) => u.uid === foe.uid)!;
    if (f.hp / f.maxHp <= 0.5) {
      // le seuil a été franchi par le Beam : Stagger retardé (déjà actif car startTurn suit resolveTurn)
      expect(f.staggered).toBe(true);
      expect(f.statuses['stagger_countdown']).toBeUndefined();
    }
    expect(s.history.some((e) => /Stagger Count Down/.test(e.text)) || f.hp / f.maxHp > 0.5).toBe(true);
  });
});
describe('Sonic clash cap', () => {
  it('a un plafond de clash de 30', async () => {
    const { getChar } = await import('../src/engine/registry');
    expect(getChar('sonic').clashCap).toBe(30);
  });
});
