import '../src/data';
import { describe, expect, it } from 'vitest';
import { canAct, createBattle, resolveTurn } from '../src/engine';

const mk = (seed = 4) => createBattle([['gilgamesh', 'sonic'], ['rodion', 'goku']], seed);
const gil = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'gilgamesh')!;

describe('Gilgamesh', () => {
  it('ses attaques infligent des effets négatifs aléatoires, jamais de buff', () => {
    let any = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = mk(seed);
      const g = gil(s); const foe = s.units.find((u) => u.charId === 'rodion')!;
      s = resolveTurn(s, [{ unit: g.uid, skillId: 'gil_s3', target: foe.uid }]);
      const logs = s.events.filter((e) => /Trésor du roi/.test(e.text));
      any += logs.length;
      for (const e of logs) expect(e.text).not.toMatch(/Power Up|Haste|Poise|Protection|Shield/);
    }
    expect(any).toBeGreaterThan(10);
  });

  it('Stagger : il se relève aussitôt et ouvre la Gate (S2 devient Gate of Babylon)', () => {
    let s = mk();
    const g = gil(s); const foe = s.units.find((u) => u.charId === 'rodion')!;
    g.hp = Math.floor(g.maxHp * 0.3);
    s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s1', target: g.uid }]);
    expect(gil(s).flags['gate']).toBeTruthy();
    expect(gil(s).staggered).toBe(false);
  });

  it('Gate ouverte : EA se charge (S1 +5, S2/Gate +10, S3 +15) puis Enuma Elish est obligatoire', () => {
    let s = mk();
    const g = gil(s); const foes = s.units.filter((u) => u.team === 1);
    g.flags['gate'] = true; g.hp = g.maxHp = 99999; // les ennemis le frappent pendant sa pause : on évite qu'il soit en Stagger
    foes.forEach((f) => { f.hp = f.maxHp = 5000; });
    const hit = (id: string) => { s = resolveTurn(s, [{ unit: gil(s).uid, skillId: id, target: foes[0].uid }]); };
    hit('gil_s1'); expect(gil(s).res['ea']).toBe(5);
    hit('gil_gate'); expect(gil(s).res['ea']).toBe(15);
    hit('gil_s3'); expect(gil(s).res['ea']).toBe(30);
    const before = s.units.filter((u) => u.team === 1).map((u) => u.hp);
    s = resolveTurn(s, [{ unit: gil(s).uid, skillId: 'gil_ex', target: null }]);
    const after = s.units.filter((u) => u.team === 1);
    after.forEach((u, i) => { expect(u.hp).toBeLessThanOrEqual(before[i] * 0.76); expect(u.statuses['rupture']?.potency).toBeGreaterThanOrEqual(24); });
    expect(s.events.filter((e) => /reçoit Bleed 24/.test(e.text)).length).toBe(2); // Enuma agit en priorité : le Bleed est déjà consommé quand les ennemis agissent
    expect(gil(s).res['ea']).toBe(0);
    // 2 tours sans agir
    expect(canAct(gil(s))).toBe(false);
    s = resolveTurn(s, []);
    expect(canAct(gil(s))).toBe(false);
    s = resolveTurn(s, []);
    expect(canAct(gil(s))).toBe(true);
  });

  it('Enkidu : une esquive réussie inflige 6 Bind et 3 Paralyze', () => {
    let ok = 0;
    for (let seed = 1; seed <= 25 && !ok; seed++) {
      let s = mk(seed);
      const g = gil(s); const foe = s.units.find((u) => u.charId === 'rodion')!;
      s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s1', target: g.uid }, { unit: g.uid, skillId: 'gil_def', target: null }]);
      const f = s.units.find((u) => u.uid === foe.uid)!;
      if (f.statuses['bind']?.potency === 6 && f.statuses['paralyze']?.potency === 3) ok++;
    }
    expect(ok).toBe(1);
  });

  it('À sa mort, son allié gagne 2 Power Up chaque tour', () => {
    let s = mk();
    const g = gil(s); const foe = s.units.find((u) => u.charId === 'rodion')!;
    g.hp = 1;
    s = resolveTurn(s, [{ unit: foe.uid, skillId: 'rodion_s3', target: g.uid }]);
    const ally = s.units.find((u) => u.charId === 'sonic')!;
    if (!gil(s).alive) {
      expect(ally.statuses['gil_legacy']).toBeDefined();
      s = resolveTurn(s, []);
      s = resolveTurn(s, []);
      expect(s.units.find((u) => u.charId === 'sonic')!.statuses['power_up']?.potency).toBeGreaterThanOrEqual(2);
    }
  });
});
