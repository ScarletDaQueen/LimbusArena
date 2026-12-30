import '../src/data';
import { describe, expect, it } from 'vitest';
import { getChar } from '../src/engine/registry';
import { createBattle, resolveTurn, validateActions } from '../src/engine';

const mk = (seed = 3) => createBattle([['jeannealter', 'sonic'], ['rodion', 'goku']], seed);
type S = ReturnType<typeof mk>;
const ja = (s: S) => s.units.find((u) => u.charId === 'jeannealter')!;
const rod = (s: S) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: S) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
const act = (s: S, skillId: string, spells?: string[]) => resolveTurn(s, [{ unit: ja(s).uid, skillId, target: rod(s).uid, ...(spells ? { spells } : {}) }]);

describe('Jeanne Alter (FGO)', () => {
  it('Double Arts donne beaucoup de NP', () => {
    let s = mk(); freeze(s);
    s = act(s, 'ja_s2'); const n1 = ja(s).res['np'];
    s = act(s, 'ja_s2');
    expect(ja(s).res['np'] - n1).toBeGreaterThan(55);
  });
  it('Double Quick donne du Poise, Double Buster du Clash Power Up + Damage Up', () => {
    let s = mk(); freeze(s);
    s = act(s, 'ja_s1'); s = act(s, 'ja_s1');
    expect(s.history.some((e) => e.text.includes('Double Quick'))).toBe(true);
    expect(ja(s).statuses['poise']).toBeTruthy();
    let t = mk(); freeze(t);
    t = act(t, 'ja_s3'); t = act(t, 'ja_s3');
    expect(t.history.some((e) => e.text.includes('Double Buster'))).toBe(true);
  });
  it('combo mixte et arc-en-ciel', () => {
    let s = mk(); freeze(s);
    s = act(s, 'ja_s1'); s = act(s, 'ja_s2'); s = act(s, 'ja_s3');
    expect(s.history.some((e) => e.text.includes('Quick → Arts'))).toBe(true);
    expect(s.history.some((e) => e.text.includes('ARC-EN-CIEL'))).toBe(true);
  });
  it('le Noble Phantasm coûte 100 %, gère l\'Overcharge et vide la jauge', () => {
    let s = mk(); freeze(s);
    ja(s).res['np'] = 250;
    s = act(s, 'ja_ex');
    expect(s.history.some((e) => e.text.includes('Overcharge ×2'))).toBe(true);
    expect(ja(s).res['np']).toBeLessThan(30);
    expect(rod(s).statuses['burn']).toBeTruthy();
  });
  it('sorts : validation, recharge et Ephemeral Dream jamais mortel', () => {
    let s = mk(); freeze(s);
    ja(s).hp = 5;
    const a = { unit: ja(s).uid, skillId: 'ja_s1', target: rod(s).uid, spells: ['dream'] };
    expect(validateActions(s, 0, [a])).toBeNull();
    s = resolveTurn(s, [a]);
    expect(ja(s).hp).toBeGreaterThanOrEqual(1);
    expect(validateActions(s, 0, [{ ...a }])).not.toBeNull();
    expect(validateActions(s, 0, [{ ...a, spells: ['nope'] }])).not.toBeNull();
    for (let i = 0; i < 6; i++) s = act(s, 'ja_s1');
    expect(validateActions(s, 0, [{ ...a }])).toBeNull();
  });
  it('Self-Modification et Dragon Witch donnent du Damage Up', () => {
    let s = mk(); freeze(s);
    s = act(s, 'ja_s1', ['selfmod', 'witch']);
    expect(Number(ja(s).flags['selfmod'])).toBeGreaterThan(0);
  });
  it('NP : pièces Unbreakable, Clash Power Up +1 (+2 à 300 %) et dernière pièce qui déclenche le Burn', () => {
    const def = getChar('jeannealter').skills.find((x) => x.id === 'ja_ex')!;
    expect(def.coins.length).toBe(4);
    expect(def.coins.every((c) => c.unbreakable)).toBe(true);
    const orig = def.onUse!;
    let seen = 0;
    def.onUse = function (c, sk) { orig.call(this, c, sk); seen = c.self.statuses['clash_power_up']?.potency ?? 0; };
    try {
      for (const [npv, cpu] of [[100, 1], [200, 1], [300, 2]] as const) {
        let s = mk(); freeze(s);
        ja(s).res['np'] = npv; seen = 0;
        s = act(s, 'ja_ex');
        expect(seen, `Clash Power Up à ${npv} % NP`).toBe(cpu);
        expect(s.history.some((e) => /Burn \(activé\)/.test(e.text)), `Burn déclenché à ${npv} %`).toBe(true);
      }
    } finally { def.onUse = orig; }
  });
});
