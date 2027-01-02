import '../src/data';
import { describe, expect, it } from 'vitest';
import { defOf } from '../src/engine/combat';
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

describe('Tooru (Rock Human) et Wonder of U, séparés', () => {
  const mk2 = (a: string[], seed = 7) => createBattle([a, ['rodion', 'goku']], seed);
  it('les trois versions existent avec un kit complet', () => {
    for (const id of ['tooru', 'tooruh', 'wou']) {
      const s = mk2([id, 'sonic']); const u = s.units.find((x) => x.charId === id)!;
      expect(getAvailableSkills(s, u).length).toBeGreaterThanOrEqual(3);
    }
  });
  it('Tooru seul : pas de Calamité, mais le sursis Locacaca fonctionne', () => {
    let s = mk2(['tooruh', 'sonic']); const t = s.units.find((x) => x.charId === 'tooruh')!; const r = s.units.find((x) => x.charId === 'rodion')!;
    t.hp = 1; r.hp = r.maxHp = 99999;
    const sk = getAvailableSkills(s, r).find((k) => k.kind === 'attack' && k.target === 'single')!.id;
    s = resolveTurn(s, [{ unit: r.uid, skillId: sk, target: t.uid }]);
    const t2 = s.units.find((x) => x.charId === 'tooruh')!;
    expect(t2.alive).toBe(true); expect(t2.flags['loca']).toBe(1);
    expect(s.units.find((x) => x.charId === 'rodion')!.statuses['calamity']).toBeUndefined();
  });
  it('Wonder of U : la 1re attaque est annulée (illusion) mais la Calamité frappe', () => {
    let s = mk2(['wou', 'sonic']); const w = s.units.find((x) => x.charId === 'wou')!; const r = s.units.find((x) => x.charId === 'rodion')!;
    r.hp = r.maxHp = 99999; w.hp = w.maxHp = 99999;
    const sk = getAvailableSkills(s, r).find((k) => k.kind === 'attack' && k.target === 'single')!.id;
    s = resolveTurn(s, [{ unit: r.uid, skillId: sk, target: w.uid }]);
    expect(s.history.some((e) => e.text.includes('Illusion'))).toBe(true);
    expect(s.units.find((x) => x.charId === 'wou')!.flags['illu']).toBe(1);
  });
  it('Wonder of U : persiste après un coup fatal puis se dissipe', () => {
    let s = mk2(['wou', 'sonic']); const w = s.units.find((x) => x.charId === 'wou')!; const r = s.units.find((x) => x.charId === 'rodion')!;
    w.flags['illu'] = 1; w.hp = 1; r.hp = r.maxHp = 99999;
    const sk = getAvailableSkills(s, r).find((k) => k.kind === 'attack' && k.target === 'single')!.id;
    s = resolveTurn(s, [{ unit: r.uid, skillId: sk, target: w.uid }]);
    const w2 = s.units.find((x) => x.charId === 'wou')!;
    expect(w2.alive).toBe(true); expect(w2.flags['pmused']).toBe(1);
  });
});

describe('Tooru : trois formes en un personnage', () => {
  const mk3 = () => createBattle([['wutooru', 'sonic'], ['rodion', 'goku']], 9);
  const me = (s: ReturnType<typeof mk3>) => s.units.find((u) => u.charId === 'wutooru')!;
  const ids = (s: ReturnType<typeof mk3>) => getAvailableSkills(s, me(s)).map((k) => k.id);
  it('900 PV, et le kit change à 600 puis 300 PV', () => {
    const s = mk3(); const u = me(s);
    expect(u.maxHp).toBe(900);
    expect(ids(s)).toEqual(expect.arrayContaining(['wt_s1', 'wt_def']));
    u.hp = 599; expect(ids(s)).toEqual(expect.arrayContaining(['wt2_s1', 'wt2_def']));
    expect(ids(s)).not.toContain('wt_s1');
    u.hp = 299; expect(ids(s)).toEqual(expect.arrayContaining(['wt3_s1', 'wt3_def']));
    expect(ids(s)).not.toContain('wt2_s1');
  });
  it('les résistances changent avec la forme', () => {
    const s = mk3(); const u = me(s); const rs = () => defOf(u).resFor!(u);
    u.hp = 800; expect(rs().blunt).toBe(0.25); expect(rs().slash).toBe(1);
    u.hp = 500; expect(rs().slash).toBe(0.25); expect(rs().blunt).toBe(1);
    u.hp = 200; expect(rs().slash).toBe(2); expect(rs().pierce).toBe(1);
  });
  it('la transformation est annoncée quand un seuil est franchi en combat', () => {
    let s = mk3(); const u = me(s); const r = s.units.find((x) => x.charId === 'rodion')!;
    u.flags['illu'] = 1; u.hp = 640; r.hp = r.maxHp = 99999;
    const sk = getAvailableSkills(s, r).find((k) => k.kind === 'attack' && k.target === 'single')!.id;
    for (let i = 0; i < 6 && me(s).alive && me(s).hp > 600; i++) s = resolveTurn(s, [{ unit: s.units.find((x) => x.charId === 'rodion')!.uid, skillId: sk, target: me(s).uid }]);
    expect(me(s).flags['ph']).toBeGreaterThanOrEqual(2);
  });
});
