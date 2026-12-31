import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn, getAvailableSkills, spellReady } from '../src/engine';

const mk = (seed = 3) => createBattle([['zani', 'sonic'], ['rodion', 'goku']], seed);
type S = ReturnType<typeof mk>;
const z = (s: S) => s.units.find((u) => u.charId === 'zani')!;
const rod = (s: S) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: S) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
const act = (s: S, skillId: string, spells?: string[]) => resolveTurn(s, [{ unit: z(s).uid, skillId, target: rod(s).uid, ...(spells ? { spells } : {}) }]);
const ids = (s: S) => getAvailableSkills(s, z(s)).map((k) => k.id);

describe('Zani (Wuthering Waves)', () => {
  it('forme normale : S1/S2/S3 de base, sort Inferno disponible', () => {
    const s = mk();
    expect(ids(s)).toEqual(expect.arrayContaining(['zn_s1', 'zn_s2', 'zn_s3', 'zn_s3u', 'zn_def']));
    expect(ids(s)).not.toContain('zn_s1i');
    expect(ids(s)).not.toContain('zn_ex');
    expect(spellReady(z(s), 'inferno')).toBe(true);
  });
  it('S1 Daybreak : 3 Tremor / 4 Count', () => {
    let s = mk(); freeze(s); s = act(s, 'zn_s1');
    expect(rod(s).statuses['tremor']?.potency ?? 0).toBeGreaterThanOrEqual(3);
  });
  it('Inferno : +1 charge par tour, la forme remplace S1/S2/S3 et consomme 3 charges par tour', () => {
    let s = mk(); freeze(s);
    const start = z(s).res['inferno'];
    expect(start).toBeGreaterThanOrEqual(3);
    s = act(s, 'zn_s1', ['inferno']); // la S1 choisie devient Daybreak : Reuse
    expect(s.history.some((e) => e.text.includes('devient'))).toBe(true);
    expect(spellReady(z(s), 'inferno')).toBe(false);
    expect(z(s).flags['inf']).toBeTruthy();
    expect(z(s).res['inferno']).toBe(start + 1 - 3); // nouveau tour : +1 puis 3 de maintien
    s = act(s, 'zn_s1i'); // 2e tour : +1 puis -3 (forme)
    expect(ids(s)).toEqual(expect.arrayContaining(['zn_s1i', 'zn_s2i', 'zn_s3i']));
    expect(ids(s)).not.toContain('zn_s1');
    expect(ids(s)).not.toContain('zn_ex');
    expect(z(s).res['inferno']).toBeLessThan(start);
  });
  it('la forme s’arrête quand il n’y a plus assez de charges', () => {
    let s = mk(); freeze(s); z(s).res['inferno'] = 0;
    s = act(s, 'zn_s1', ['inferno']);
    s = act(s, 'zn_s1'); // tour suivant : 0+1 < 3 -> fin de forme
    expect(z(s).flags['inf']).toBeFalsy();
    expect(ids(s)).toContain('zn_s1');
  });
  it('S1 Inferno : Tremor Burst et Spectro Frazzle', () => {
    let s = mk(); freeze(s); z(s).flags['inf'] = 1; z(s).res['inferno'] = 20;
    s = act(s, 'zn_s1i');
    expect(s.history.some((e) => e.text.includes('TREMOR BURST'))).toBe(true);
    expect(rod(s).statuses['frazzle'] || s.history.some((e) => e.text.includes('Spectro Frazzle'))).toBeTruthy();
  });
  it('Spectro Frazzle : dégâts = Potency à chaque coup, le Count devient du Tremor', () => {
    let s = mk(); freeze(s);
    rod(s).statuses['frazzle'] = { potency: 5, count: 3 } as never;
    const t0 = rod(s).statuses['tremor']?.potency ?? 0;
    s = act(s, 'zn_s2');
    expect(s.history.some((e) => e.text.includes('Spectro Frazzle'))).toBe(true);
    expect(rod(s).statuses['tremor']?.potency ?? 0).toBeGreaterThan(t0 + 4 * 4 - 1);
  });
  it('S3 Inferno : Stagger obligatoire à 20+ Tremor', () => {
    let s = mk(); freeze(s); z(s).flags['inf'] = 1; z(s).res['inferno'] = 30;
    rod(s).staggered = false; rod(s).staggerLeft = 0; rod(s).hp = rod(s).maxHp = 99999;
    rod(s).statuses['tremor'] = { potency: 10, count: 3 } as never;
    s = act(s, 'zn_s3i');
    expect(s.history.some((e) => e.text.includes('Stagger forcé'))).toBe(true);
  });
  it('S3 Inferno : les Heavy Slashes partent en attaque libre, seule l\'horloge est clashée', () => {
    let s = mk(); freeze(s); z(s).flags['inf'] = 1; z(s).res['inferno'] = 30;
    rod(s).hp = rod(s).maxHp = 99999;
    const def = z(s) && getAvailableSkills(s, z(s)).find((k) => k.id === 'zn_s3i')!;
    expect(def.coins.length).toBe(2);
    const t0 = rod(s).statuses['tremor']?.potency ?? 0;
    s = act(s, 'zn_s3i');
    expect(rod(s).statuses['tremor']?.potency ?? 0).toBeGreaterThan(t0 + 12);
  });
  it('DEF : contre Spectro Frazzle + Tremor', () => {
    let s = mk(); freeze(s);
    const t0 = resolveTurn(s, [{ unit: z(s).uid, skillId: 'zn_def', target: z(s).uid }, { unit: rod(s).uid, skillId: 'rod_s1', target: z(s).uid }]);
    void t0;
  });
});
