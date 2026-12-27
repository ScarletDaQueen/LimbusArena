import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';
import { getChar } from '../src/engine/registry';

const mk = (seed = 3) => createBattle([['erza', 'sonic'], ['rodion', 'goku']], seed);
type S = ReturnType<typeof mk>;
const ez = (s: S) => s.units.find((u) => u.charId === 'erza')!;
const foes = (s: S) => s.units.filter((u) => u.team === 1);
const freeze = (s: S) => foes(s).forEach((u) => { u.hp = u.maxHp = 99999; u.staggered = true; u.staggerLeft = 99; });
const sk = (id: string) => getChar('erza').skills.find((k) => k.id === id)!;
const act = (s: S, skillId: string, target: string | null) => resolveTurn(s, [{ unit: ez(s).uid, skillId, target }]);
const rod = (s: S) => s.units.find((u) => u.charId === 'rodion')!;

describe('Erza', () => {
  it('la Magie monte chaque tour', () => {
    let s = mk(); freeze(s); const m0 = ez(s).res['magic'];
    s = act(s, 'ere_s1', rod(s).uid);
    expect(ez(s).res['magic']).toBeGreaterThan(m0);
  });
  it('Requip change d\'armure et remplace S2/S3', () => {
    let s = mk(); freeze(s);
    expect(sk('ere_hw2').available!(ez(s), s)).toBe(false);
    s = act(s, 'ere_def8', null);
    expect(Number(ez(s).flags['armor'])).toBe(8);
    expect(sk('ere_hw2').available!(ez(s), s)).toBe(true);
    expect(sk('ere_s2').available!(ez(s), s)).toBe(false);
    expect(sk('ere_def8').available!(ez(s), s)).toBe(false);
  });
  it('chaque armure a un S2 et un S3 disponibles (avec Magie)', () => {
    const s = mk(); ez(s).res['magic'] = 100;
    for (let k = 0; k < 11; k++) {
      ez(s).flags['armor'] = k; ez(s).res['charge'] = 0;
      const a2 = getChar('erza').skills.filter((x) => x.slot === 's2' && x.available!(ez(s), s));
      const a3 = getChar('erza').skills.filter((x) => x.slot === 's3' && x.available!(ez(s), s));
      expect([k, a2.length]).toEqual([k, 1]);
      expect([k, a3.length]).toEqual([k, 1]);
    }
  });
  it('Blumenblatt touche tous les ennemis (Rupture)', () => {
    let s = mk(); freeze(s); ez(s).flags['armor'] = 3; ez(s).res['magic'] = 60;
    const before = foes(s).map((u) => u.hp);
    s = act(s, 'ere_wh3', rod(s).uid);
    expect(foes(s).every((u, i) => u.hp < before[i])).toBe(true);
    expect(s.history.some((h) => /Rupture/.test(h.text))).toBe(true);
  });
  it('Seraph pose Bind / Paralyze, Sea pose Sinking, Purgatory pose Burn + Tremor', () => {
    for (const [k, id, st] of [[5, 'ere_se2', 'bind'], [7, 'ere_sea2', 'sinking'], [2, 'ere_hf2', 'burn']] as const) {
      let s = mk(); freeze(s); ez(s).flags['armor'] = k;
      s = act(s, id, rod(s).uid);
      expect(Object.keys(rod(s).statuses), id).toContain(st);
    }
  });
  it('Lightning Empress : la Charge monte et débloque S1/S2/S3 améliorées', () => {
    const s = mk(); ez(s).flags['armor'] = 6; ez(s).res['magic'] = 100; ez(s).res['charge'] = 0;
    expect(sk('ere_li1u').available!(ez(s), s)).toBe(false);
    ez(s).res['charge'] = 12;
    expect(sk('ere_li1u').available!(ez(s), s)).toBe(true);
    expect(sk('ere_li2u').available!(ez(s), s)).toBe(true);
    expect(sk('ere_li2').available!(ez(s), s)).toBe(false);
    expect(sk('ere_li3u').available!(ez(s), s)).toBe(true);
    let s2 = mk(); freeze(s2); ez(s2).flags['armor'] = 6;
    s2 = act(s2, 'ere_s1', rod(s2).uid);
    expect(ez(s2).res['charge']).toBeGreaterThan(0);
  });
  it('Finale : coûte la Magie et des PV', () => {
    let s = mk(); freeze(s); ez(s).res['magic'] = 100; ez(s).flags['armor'] = 1; const hp0 = ez(s).hp;
    s = act(s, 'ere_ex', rod(s).uid);
    expect(ez(s).hp).toBeLessThan(hp0);
    expect(ez(s).res['magic']).toBeLessThan(100);
    expect(rod(s).statuses['bleed']).toBeTruthy();
  });
});
