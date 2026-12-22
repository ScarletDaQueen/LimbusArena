import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

describe('Ragna — Silverine Resolve / Aura', () => {
  it('Aura : au début du tour, 1 Silverine donne Clash Power Up 2 et Damage Up 1 aux alliés', () => {
    const s = createBattle([['ragna', 'sonic'], ['rodion', 'goku']], 3);
    const rg = s.units.find((u) => u.charId === 'ragna')!;
    expect(rg.res['silverine'] ?? 0).toBe(0);
    rg.res['silverine'] = 3;
    const s2 = resolveTurn(s, []);
    const r2 = s2.units.find((u) => u.charId === 'ragna')!, al = s2.units.find((u) => u.charId === 'sonic')!;
    expect(al.statuses['damage_up']?.potency).toBe(1);
    expect(al.statuses['clash_power_up']?.potency).toBe(2);
    expect(r2.res['silverine']).toBeGreaterThanOrEqual(0);
  });
  it('Remise de Stagger à 5 Silverine, puis −3', () => {
    const s = createBattle([['ragna', 'sonic'], ['rodion', 'goku']], 3);
    const rg = s.units.find((u) => u.charId === 'ragna')!;
    rg.res['silverine'] = 6; rg.hp = Math.floor(rg.maxHp * 0.52); s.units.filter((u) => u.team === 0 && u.uid !== rg.uid).forEach((u) => { u.staggered = true; u.staggerLeft = 3; });
    const foe = s.units.find((u) => u.charId === 'goku')!;
    const s2 = resolveTurn(s, [{ unit: foe.uid, skillId: 'goku_s1', target: rg.uid }]);
    expect(s2.units.find((u) => u.charId === 'ragna')!.staggered).toBe(false);
    expect(s2.events.some((e) => /Silverine Resolve|Aura/.test(e.text))).toBe(true);
  });
});
