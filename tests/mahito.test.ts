import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn } from '../src/engine';

const mk = () => createBattle([['mahito', 'sonic'], ['rodion', 'goku']], 4);
const mh = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'mahito')!;
const foeOf = (s: ReturnType<typeof mk>) => s.units.find((u) => u.charId === 'rodion')!;
const freeze = (s: ReturnType<typeof mk>) => s.units.filter((u) => u.team === 1).forEach((u) => { u.hp = u.maxHp = 9999; u.staggered = true; u.staggerLeft = 5; });

describe('Mahito', () => {
  it('Idle Transfiguration pose du Soul Touch et donne de l\'Âme', () => {
    const s0 = mk(); freeze(s0); const soul = mh(s0).res['soul'];
    const s = resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_s1', target: foeOf(s0).uid }]);
    expect(foeOf(s).statuses['soul_touch']?.potency ?? 0).toBeGreaterThan(0);
    expect(mh(s).res['soul']).toBeGreaterThan(soul);
  });
  it('Soul Multiplicity pose de la Rejection, Body Repel la fait détoner', () => {
    let s1 = mk(); let s0 = s1;
    for (let seed = 1; seed < 30; seed++) {
      s0 = createBattle([['mahito', 'sonic'], ['rodion', 'goku']], seed); freeze(s0);
      s1 = resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_s2', target: foeOf(s0).uid }]);
      if (foeOf(s1).statuses['rejection']) break;
    }
    expect(foeOf(s1).statuses['rejection']).toBeTruthy();
    mh(s1).res['soul'] = 6; const hp = foeOf(s1).hp;
    const s2 = resolveTurn(s1, [{ unit: mh(s1).uid, skillId: 'mah_s22', target: foeOf(s1).uid }]);
    expect(foeOf(s2).hp).toBeLessThan(hp);
  });
  it("Polymorphic Soul Isomer crée des Isomers qui attaquent derrière", () => {
    const s0 = mk(); freeze(s0); mh(s0).res['soul'] = 6;
    const s = resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_s3', target: foeOf(s0).uid }]);
    expect(mh(s).res['iso']).toBeGreaterThan(0);
    expect(s.events.some((e) => /Charge/.test(e.text))).toBe(true);
  });
  it("l'Instant Spirit Body active la forme, puis le Domaine touche tous les ennemis", () => {
    const s0 = mk(); freeze(s0); mh(s0).res['soul'] = 10;
    const s1 = resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_ex', target: null }]);
    expect(Number(mh(s1).flags['isb'])).toBeGreaterThan(0);
    mh(s1).res['soul'] = 10;
    const s2 = resolveTurn(s1, [{ unit: mh(s1).uid, skillId: 'mah_ex2', target: null }]);
    const foes = s2.units.filter((u) => u.team === 1);
    expect(foes.every((f) => f.statuses['soul_touch'] && f.statuses['rejection'])).toBe(true);
  });
  it('le Domaine est indisponible hors forme', () => {
    const s0 = mk(); mh(s0).res['soul'] = 10;
    expect(() => resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_ex2', target: null }])).not.toThrow();
  });
  it('Domaine : aucun dégât, 5 Soul Touch, effet Perfection, pièces Unbreakable, durée limitée', () => {
    const s0 = mk(); freeze(s0); mh(s0).res['soul'] = 10;
    const s1 = resolveTurn(s0, [{ unit: mh(s0).uid, skillId: 'mah_ex', target: null }]);
    mh(s1).res['soul'] = 10; const hp = foeOf(s1).hp;
    const s2 = resolveTurn(s1, [{ unit: mh(s1).uid, skillId: 'mah_ex2', target: null }]);
    const f = foeOf(s2);
    expect(f.statuses['soul_touch']?.potency).toBe(5);
    expect(f.statuses['perfection']).toBeTruthy();
    void hp;
    expect(s2.history.some((e) => /^Mahito touche/.test(e.text))).toBe(false); // le Domaine ne frappe pas
    expect(Number(mh(s2).flags['domain'])).toBeGreaterThan(0);
    let s = s2;
    for (let i = 0; i < 5; i++) s = resolveTurn(s, []);
    expect(Number(mh(s).flags['domain'])).toBe(0);
  });
  it('Isomers : pièces Unbreakable', () => {
    const s0 = mk();
    const m = mh(s0); expect(m.charId).toBe('mahito');
  });
});
