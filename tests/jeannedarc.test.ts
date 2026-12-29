import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';
import { getChar } from '../src/engine/registry';

const mk = (seed = 3) => createBattle([['jeannedarc', 'sonic'], ['rodion', 'goku']], seed);
type S = ReturnType<typeof mk>;
const jd = (s: S) => s.units.find((u) => u.charId === 'jeannedarc')!;
const rod = (s: S) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: S) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
const act = (s: S, skillId: string, spells?: string[]) => resolveTurn(s, [{ unit: jd(s).uid, skillId, target: skillId === 'jd_ex' ? null : rod(s).uid, ...(spells ? { spells } : {}) }]);

describe("Jeanne d'Arc (Ruler)", () => {
  it('combos Double Arts / arc-en-ciel', () => {
    let s = mk(); freeze(s);
    s = act(s, 'jd_s2'); s = act(s, 'jd_s2');
    expect(s.history.some((e) => e.text.includes('Double Arts'))).toBe(true);
    s = act(s, 'jd_s1'); s = act(s, 'jd_s3');
    expect(s.history.some((e) => e.text.includes('ARC-EN-CIEL'))).toBe(true);
  });
  it('Luminosité Eternelle : invulnérabilité équipe, Overcharge, jauge vidée, Bind', () => {
    let s = mk(); freeze(s);
    jd(s).res['np'] = 300;
    const ally = s.units.find((u) => u.charId === 'sonic')!; ally.hp = 10;
    s = act(s, 'jd_ex');
    expect(s.history.some((e) => e.text.includes('Overcharge ×3'))).toBe(true);
    expect(s.units.find((u) => u.uid === ally.uid)!.hp).toBeGreaterThan(10);
    expect(jd(s).res['np']).toBeLessThan(30);
  });
  it('ses cartes donnent Protection + Clash Power Up aux alliés avant les clashs', () => {
    let s = mk(); freeze(s);
    const sk = getChar('jeannedarc').skills.find((k) => k.id === 'jd_s3')!;
    const orig = sk.onUse!; let seen: Record<string, { potency: number }> | null = null;
    sk.onUse = (c, rt) => { orig(c, rt); seen = { ...c.alliesOf(c.self)[0].statuses }; };
    s = act(s, 'jd_s3');
    sk.onUse = orig;
    expect(seen!['protection']?.potency).toBe(3);
    expect(seen!['clash_power_up']?.potency).toBe(3);
  });
  it('sorts utilisables et en recharge', () => {
    let s = mk(); freeze(s);
    s = act(s, 'jd_s1', ['revelation', 'light']);
    expect(Number(jd(s).flags['cd_revelation'])).toBeGreaterThan(0);
  });
});
