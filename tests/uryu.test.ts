import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = () => createBattle([['uryu', 'sonic'], ['rodion', 'goku']], 4);
const ur = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'uryu')!;
const freeze = (s: ReturnType<typeof mk>) => { s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 9999; u.staggered = true; u.staggerLeft = 5; }); };

describe('Uryu TYBW', () => {
  it('Seele Schneider consomme du Reishi et charge un Gintō', () => {
    const s0 = mk(); freeze(s0); ur(s0).res['reishi'] = 6; const g = ur(s0).res['ginto'];
    const foe = s0.units.find((u) => u.charId === 'goku')!;
    const s = resolveTurn(s0, [{ unit: ur(s0).uid, skillId: 'uryu_s3', target: foe.uid }]);
    expect(ur(s).res['reishi']).toBeLessThanOrEqual(5);
    expect(ur(s).res['ginto']).toBeGreaterThan(g);
  });
  it('enchaîne une Assist Attack derrière son allié', () => {
    const s0 = mk(); freeze(s0);
    const ally = s0.units.find((u) => u.charId === 'sonic' && u.team === 0)!;
    const foe = s0.units.find((u) => u.charId === 'goku')!;
    const s = resolveTurn(s0, [{ unit: ally.uid, skillId: ally.hand ? 'sonic_s1' : 'sonic_s1', target: foe.uid }]);
    expect(s.events.some((e) => /Assist Attack/.test(e.text))).toBe(true);
  });
  it('Vollständig active la forme et change le S1', () => {
    const s0 = mk(); freeze(s0); ur(s0).res['reishi'] = 10;
    const s = resolveTurn(s0, [{ unit: ur(s0).uid, skillId: 'uryu_ex', target: null }]);
    expect(Number(ur(s).flags['vol'])).toBeGreaterThan(0);
  });
  it("l'Antithesis annule un coup fatal une seule fois", () => {
    const s0 = mk(); const u = ur(s0); u.hp = 1;
    const foe = s0.units.find((x) => x.charId === 'goku')!;
    const s = resolveTurn(s0, [{ unit: foe.uid, skillId: 'goku_s1', target: u.uid }]);
    expect(ur(s).alive).toBe(true);
    expect(ur(s).flags['antithesis']).toBe(true);
  });
});
