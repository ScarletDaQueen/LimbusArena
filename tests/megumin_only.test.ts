import '../src/data';
import { expect, it } from 'vitest';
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
