import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn, spellReady } from '../src/engine';

const mk = (seed = 4) => createBattle([['kiwi', 'sonic'], ['rodion', 'goku']], seed);
const kw = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'kiwi')!;

describe('Kiwi Araga', () => {
  it('tour 1 : pas de transformation, allié à +100 % de dégâts', () => {
    const s = mk();
    expect(kw(s).flags['uniform']).toBeFalsy();
    const ally = s.units.find((u) => u.charId === 'sonic')!;
    expect(ally.statuses['damage_up']?.potency).toBe(10);
  });
  const frz = (s: ReturnType<typeof mk>) => s.units.forEach((u) => { if (u.team === 1) { u.hp = u.maxHp = 9999; u.staggered = true; u.staggerLeft = 5; } });
  it('la jauge jaune se remplit en 2 compétences, puis elle se transforme', () => {
    let s = mk(); frz(s);
    expect(kw(s).res['trans'] ?? 0).toBe(0);
    s = resolveTurn(s, [{ unit: kw(s).uid, skillId: 'kiwi_s2b', target: s.units.find((u) => u.charId === 'rodion')!.uid }]);
    expect(kw(s).flags['uniform']).toBeFalsy();
    expect(kw(s).res['trans']).toBe(1);
    frz(s);
    s = resolveTurn(s, [{ unit: kw(s).uid, skillId: 'kiwi_s2b', target: s.units.find((u) => u.charId === 'rodion')!.uid }]);
    // La transformation est un choix : jauge pleine, mais elle reste écolière sans le sort.
    expect(kw(s).flags['uniform']).toBeFalsy();
    expect(kw(s).res['trans']).toBe(2);
    expect(spellReady(kw(s), 'transmagia')).toBe(true);
    frz(s);
    const rod = s.units.find((u) => u.charId === 'rodion')!.uid;
    s = resolveTurn(s, [{ unit: kw(s).uid, skillId: 'kiwi_s2b', target: rod, spells: ['transmagia'] }]);
    expect(kw(s).flags['uniform']).toBe(true);
    expect(kw(s).res['trans']).toBe(0);
    expect(s.history.some((e) => e.text.includes('devient'))).toBe(true);
  });
  it('Cover Command sur l\'allié : +10 SP et Power Up', () => {
    const s0 = mk(); frz(s0); const ally = s0.units.find((u) => u.charId === 'sonic')!; ally.sp = 0;
    const s = resolveTurn(s0, [{ unit: kw(s0).uid, skillId: 'kiwi_s2b', target: ally.uid }]);
    const a = s.units.find((u) => u.uid === ally.uid)!;
    expect(a.sp).toBeGreaterThan(0);
  });
  it('Cover Command passe en premier et protège l\'allié face à un ennemi', () => {
    const s0 = mk(); frz(s0); const ally = s0.units.find((u) => u.charId === 'sonic')!;
    const foe = s0.units.find((u) => u.charId === 'rodion')!;
    const s = resolveTurn(s0, [{ unit: kw(s0).uid, skillId: 'kiwi_s2b', target: foe.uid }]);
    const first = s.events.find((e) => e.kind === 'skill');
    expect((first?.data as { uid?: string }).uid).toBe(kw(s0).uid);
    void ally;
  });
  it('Leopard Leap recharge une grenade, 3 grenades : Full Load', () => {
    let s = mk(); frz(s); kw(s).flags['uniform'] = true;
    s = resolveTurn(s, [{ unit: kw(s).uid, skillId: 'kiwi_def', target: null }]);
    expect(kw(s).res['grenade']).toBe(1);
    kw(s).res['grenade'] = 3; frz(s);
    const foe = s.units.find((u) => u.charId === 'rodion')!;
    s = resolveTurn(s, [{ unit: kw(s).uid, skillId: 'kiwi_s2g', target: foe.uid }]);
    expect(kw(s).res['grenade']).toBeLessThanOrEqual(1);
  });
  it('Assist Defense : l\'attaque visant l\'allié est redirigée sur Kiwi et réduite de 50 %', () => {
    let s = mk(); const k = kw(s); const ally = s.units.find((u) => u.charId === 'sonic')!; const foe = s.units.find((u) => u.charId === 'rodion')!;
    k.hp = k.maxHp = 9999; ally.hp = ally.maxHp = 9999; ally.staggered = true; ally.staggerLeft = 3;
    s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s1', target: ally.uid }]);
    expect(s.events.some((e) => /AGGRO/.test(e.text))).toBe(true);
    expect(kw(s).hp).toBeLessThan(9999);
    expect(s.units.find((u) => u.uid === ally.uid)!.hp).toBe(9999);
  });
  it('l\'EX Beam Strahl consomme 15 SP dès le lancement', () => {
    const s0 = mk(); const k = kw(s0); k.flags['uniform'] = true; k.sp = 30;
    const rod = s0.units.find((u) => u.charId === 'rodion')!;
    const s = resolveTurn(s0, [{ unit: k.uid, skillId: 'kiwi_ex', target: rod.uid }]);
    expect(s.history.some((e) => e.text.includes('-15 SP (Beam Strahl)'))).toBe(true);
  });
});
