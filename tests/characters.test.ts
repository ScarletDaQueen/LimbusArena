import { describe, expect, it } from 'vitest';
import '../src/data';
import { ALL_CHARACTERS } from '../src/data';
import { createBattle, damageFixed, endTurn, getAvailableSkills, resolveTurn, startTurn, makeCtx, SINS, DAMAGE_TYPES } from '../src/engine';
import { chooseActions } from '../src/ai/ai';

describe('Roster', () => {
  it('contient 16 personnages bien formés', () => {
    expect(ALL_CHARACTERS.length).toBe(16);
    for (const c of ALL_CHARACTERS) {
      expect(c.skills.length).toBeGreaterThan(2);
      for (const t of DAMAGE_TYPES) expect(c.res[t]).toBeGreaterThan(0);
      for (const s of SINS) expect(c.sinRes[s]).toBeGreaterThan(0);
      for (const sk of c.skills) {
        expect(SINS).toContain(sk.sin);
        expect(sk.id.length).toBeGreaterThan(0);
      }
      expect(c.hp).toBeGreaterThan(100);
    }
    expect(new Set(ALL_CHARACTERS.map((c) => c.id)).size).toBe(16);
  });
  it('chaque personnage peut jouer des parties contre tous les autres sans erreur', () => {
    for (const a of ALL_CHARACTERS) for (const b of ALL_CHARACTERS) {
      let s = createBattle([[a.id, b.id], [b.id, a.id]], 99);
      const rng = { rng: 5 };
      for (let i = 0; i < 6 && s.winner === null; i++) s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
    }
  });
});

describe('Résurrection (Subaru)', () => {
  it('se déclenche une seule fois ; la 2e mort est définitive', () => {
    const s = createBattle([['subaru', 'sonic'], ['sonic', 'sonic']], 3);
    const u = s.units[0];
    damageFixed(s, u, 99999, s.units[2], 'test');
    expect(u.alive).toBe(true);
    expect(u.flags['revived']).toBe(true);
    expect(u.hp).toBeLessThan(u.maxHp / 2);
    expect(u.sp).toBeLessThan(0);
    u.invulnerable = false;
    damageFixed(s, u, 99999, s.units[2], 'test');
    expect(u.alive).toBe(false);
  });
});

describe('Transformation (Sonic → Super Sonic)', () => {
  it('7 Emeralds : transformation, Speed 12, S3-3 obligatoire, puis retour à la normale', () => {
    const s = createBattle([['sonic', 'sonic'], ['megumin', 'megumin']], 8);
    const son = s.units[0];
    son.res['emeralds'] = 7;
    endTurn(s);
    expect(son.flags['super']).toBe(true);
    startTurn(s);
    expect(son.speed).toBe(12);
    expect(son.invulnerable).toBe(true);
    const avail = getAvailableSkills(s, son);
    expect(avail.map((x) => x.id)).toEqual(['sonic_s3_3']);
    const r = resolveTurn(s, [{ unit: 'p0-0', skillId: 'sonic_s3_3', target: null }]);
    const after = r.units[0];
    expect(after.flags['super']).toBe(false);
    expect(after.res['emeralds']).toBe(0);
    // l'ultime touche tous les adversaires
    expect(r.units[2].hp + r.units[3].hp).toBeLessThan(r.units[2].maxHp + r.units[3].maxHp);
  });
  it('Homing Jump : le Tails de la 1re pièce n’annule PAS pendant le clash', () => {
    const s = createBattle([['sonic'], ['sonic']], 21);
    const r = resolveTurn(s, [
      { unit: 'p0-0', skillId: 'sonic_s2', target: 'p1-0' },
      { unit: 'p1-0', skillId: 'sonic_s2', target: 'p0-0' },
    ]);
    // pendant le clash il n'y a jamais d'« ANNULÉE » avant la fin de l'échange
    const log = r.history.map((e) => e.text);
    const iClashEnd = log.findIndex((t) => t.includes('remporte le Clash'));
    const iCancel = log.findIndex((t) => t.includes('ANNULÉE'));
    if (iCancel >= 0 && iClashEnd >= 0) expect(iCancel).toBeGreaterThan(iClashEnd);
  });
  it('Speed Blitz : +1 Base Power par point de Speed d’avance (plafonné)', () => {
    const s = createBattle([['sonic'], ['megumin']], 13);
    s.units[0].speed = 6;
    s.units[1].speed = 3;
    const r = resolveTurn(s, [{ unit: 'p0-0', skillId: 'sonic_s1', target: 'p1-0' }]);
    expect(r.history.some((e) => e.text.includes('bonus de Base Power +3'))).toBe(true);
  });
  void makeCtx;
});
