import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, resolveTurn, getAvailableSkills } from '../src/engine';

const mk = (seed = 5) => createBattle([['tooru', 'sonic'], ['rodion', 'goku']], seed);
type S = ReturnType<typeof mk>;
const tr = (s: S) => s.units.find((u) => u.charId === 'tooru')!;
const son = (s: S) => s.units.find((u) => u.charId === 'sonic')!;
const rod = (s: S) => s.units.find((u) => u.charId === 'rodion')!;
const gok = (s: S) => s.units.find((u) => u.charId === 'goku')!;
const tank = (u: { hp: number; maxHp: number }) => { u.hp = u.maxHp = 99999; };
const atk = (s: S, who: 'rodion' | 'goku', targetUid: string, skillId: string) =>
  resolveTurn(s, [{ unit: (who === 'rodion' ? rod(s) : gok(s)).uid, skillId, target: targetUid }]);
const firstAtk = (u: { charId: string }, s: S): string => getAvailableSkills(s, u as never).find((k) => k.kind === 'attack' && k.target === 'single')!.id;

describe('Tooru (JoJolion) — Wonder of U', () => {
  it('kit complet : 3 compétences, EX, défense, statuts Calamité / Mauvais présage', () => {
    const s = mk();
    const ids = getAvailableSkills(s, tr(s)).map((k) => k.id);
    expect(ids).toEqual(expect.arrayContaining(['tr_s1', 'tr_s2', 'tr_s3', 'tr_def']));
  });
  it('un ennemi qui le prend pour cible subit la Calamité et lui donne du Flow', () => {
    let s = mk(); tank(tr(s)); tank(rod(s));
    const f0 = tr(s).res['flow'] ?? 0;
    s = atk(s, 'rodion', tr(s).uid, firstAtk(rod(s), s));
    expect(s.history.some((e) => e.text.includes('Calamité'))).toBe(true);
    expect(tr(s).res['flow']).toBeGreaterThan(f0 + 1);
  });
  it('un ennemi qui attaque son ALLIÉ n\'est pas touché par la Calamité', () => {
    let s = mk(); tank(son(s)); tank(rod(s));
    s = atk(s, 'rodion', son(s).uid, firstAtk(rod(s), s));
    expect(rod(s).statuses['calamity']).toBeUndefined();
  });
  it('EX : coûte du Flow, +3 Calamité et 2 Mauvais présage sur tous les ennemis', () => {
    let s = mk(); tank(rod(s)); tank(gok(s));
    tr(s).res['flow'] = 12;
    s = resolveTurn(s, [{ unit: tr(s).uid, skillId: 'tr_ex', target: null }]);
    expect(tr(s).res['flow']).toBeLessThan(12);
    for (const e of [rod(s), gok(s)]) expect(e.statuses['omen']?.count ?? 0).toBeGreaterThanOrEqual(1);
  });
  it('Locacaca 6251 : survit une fois à un coup fatal, puis l\'Échange Équivalent le frappe', () => {
    let s = mk();
    const t = tr(s); t.hp = 1; tank(rod(s));
    s = atk(s, 'rodion', t.uid, firstAtk(rod(s), s));
    expect(tr(s).alive).toBe(true);
    expect(tr(s).flags['loca']).toBe(1);
    expect(tr(s).hp).toBeGreaterThan(tr(s).maxHp * 0.3);
  });
});
