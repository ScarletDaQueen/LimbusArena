import '../src/data';
import { describe, expect, it } from 'vitest';
import { createBattle, getChar, resolveTurn } from '../src/engine';

it("Megumin's only magic! : chargé à 3, la défense lance Chant automatiquement", () => {
  let s = createBattle([['megumin', 'sonic'], ['sonic', 'sonic']], 7);
  const log: Array<[number, number, number]> = [];
  for (let t = 1; t <= 4; t++) {
    const acts = s.units.filter((x) => x.alive).map((u) => {
      const d = getChar(u.charId);
      const foe = s.units.find((x) => x.team !== u.team && x.alive)!;
      const sk = u.charId === 'megumin' ? d.skills.find((k) => k.slot === 'def')! : d.skills.find((k) => k.slot === 's1')!;
      return { unit: u.uid, skillId: sk.id, target: sk.target === 'self' ? null : foe.uid };
    });
    s = resolveTurn(s, acts);
    const m = s.units.find((u) => u.charId === 'megumin')!;
    log.push([m.res['only'] ?? 0, m.statuses['chant']?.count ?? 0, Number(m.flags['chantTurn'] ?? -1)]);
  }
  console.log(JSON.stringify(log));
  // La charge compte le tour 1 (début de combat) : 3 au début du tour 3.
  expect(log[0][0]).toBe(2);
  expect(log[1][0]).toBe(3);
  // Tour 3 : la défense déclenche Chant (statut posé, charge remise à 0 puis +1 au tour suivant).
  expect(log[2][1]).toBeGreaterThan(0);
  expect(log[2][2]).toBe(3);
  expect(log[2][0]).toBe(1);
});

describe('Megumin : réveil après Explosion', () => {
  it('reste Stagger 3 tours puis se relève avec 4 Fragile', () => {
    let s = createBattle([['megumin', 'sonic'], ['rodion', 'goku']], 11);
    const m = s.units[0];
    m.statuses['chant'] = { count: 1, potency: 0 } as never;
    m.flags['chantTurn'] = -1;
    m.res['mana'] = 12;
    s = resolveTurn(s, [{ unit: m.uid, skillId: 'megu_explosion', target: null }]);
    const mm = () => s.units.find((u) => u.uid === m.uid)!;
    expect(mm().staggered).toBe(true);
    let t = 0;
    while (mm().staggered && t < 8) { s = resolveTurn(s, []); t++; }
    expect(t).toBe(3);
    expect(mm().statuses['exhausted']).toBeUndefined();
    expect(mm().statuses['fragile']?.potency).toBe(4);
  });
});

describe('Ryoshu : plus immortelle', () => {
  it('un coup létal la tue (dernier souffle une seule fois), même avec un allié HoS vivant', () => {
    let s = createBattle([['ryoshu', 'rodion'], ['sonic', 'goku']], 5);
    const r = s.units.find((u) => u.charId === 'ryoshu')!;
    const att = s.units.find((u) => u.charId === 'sonic')!;
    let deaths = 0;
    for (let i = 0; i < 12 && r.alive; i++) {
      r.hp = 1; r.invulnerable = false;
      const st = resolveTurn(s, [{ unit: att.uid, skillId: 'sonic_s1', target: r.uid }]);
      s = st;
      deaths = s.units.find((u) => u.uid === r.uid)!.alive ? 0 : 1;
      if (deaths) break;
    }
    expect(deaths).toBe(1);
  });
});

describe('Ryoshu : invincibilité du dernier souffle', () => {
  it('dure tout le tour (plusieurs coups) puis disparaît', () => {
    const s0 = createBattle([['ryoshu', 'rodion'], ['sonic', 'goku']], 5);
    const r = s0.units.find((u) => u.charId === 'ryoshu')!;
    r.hp = 1;
    const atts = s0.units.filter((u) => u.team === 1);
    const s = resolveTurn(s0, atts.map((a) => ({ unit: a.uid, skillId: a.charId === 'sonic' ? 'sonic_s1' : 'goku_s1', target: r.uid })));
    const rr = s.units.find((u) => u.uid === r.uid)!;
    expect(rr.alive).toBe(true);
    expect(rr.hp).toBe(1);
    expect(rr.invulnerable).toBe(false);
  });
});

describe('Sonic : fin de Super Sonic', () => {
  it('3 Bind au tour suivant', () => {
    let s = createBattle([['sonic', 'ryoshu'], ['rodion', 'goku']], 3);
    const so = s.units.find((u) => u.charId === 'sonic')!;
    so.flags['super'] = true; so.flags['revertPending'] = true; so.res['emeralds'] = 7;
    s = resolveTurn(s, []);
    const n = s.units.find((u) => u.uid === so.uid)!;
    expect(n.flags['super']).toBe(false);
    expect(n.statuses['bind']?.potency).toBe(3);
  });
});
