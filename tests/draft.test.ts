import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS } from '../src/data';
import { PICK_ORDER, createDraft, draftActor, draftBan, draftPick } from '../src/draft/draft';

const ids = CHARACTER_IDS;
function play(seed: number) {
  const d = createDraft(seed, ids);
  while (d.phase === 'pick') draftPick(d, PICK_ORDER[d.step], d.offers[0]);
  return d;
}

describe('Draft', () => {
  it('3 propositions aléatoires par pick, 3 picks par joueur, pas de doublons', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const d = createDraft(seed, ids);
      expect(d.offers.length).toBe(3);
      while (d.phase === 'pick') {
        expect(d.offers.length).toBe(3);
        expect(draftPick(d, PICK_ORDER[d.step], d.offers[seed % 3])).toBeNull();
      }
      expect(d.picks[0].length).toBe(3);
      expect(d.picks[1].length).toBe(3);
      expect(new Set([...d.picks[0], ...d.picks[1]]).size).toBe(6);
    }
  });
  it('refuse un pick hors tour, hors proposition ou déjà pris', () => {
    const d = createDraft(5, ids);
    const actor = PICK_ORDER[0];
    expect(draftPick(d, (1 - actor) as 0 | 1, d.offers[0])).not.toBeNull();
    const notOffered = ids.find((x) => !d.offers.includes(x))!;
    expect(draftPick(d, actor, notOffered)).not.toBeNull();
    expect(draftPick(d, actor, d.offers[0])).toBeNull();
  });
  it('un personnage pris n’est plus jamais proposé ; les autres restent disponibles', () => {
    const d = createDraft(9, ids);
    const first = d.offers[0];
    draftPick(d, PICK_ORDER[0], first);
    expect(d.offers).not.toContain(first);
    const seen = new Set<string>();
    while (d.phase === 'pick') {
      d.offers.forEach((o) => seen.add(o));
      draftPick(d, PICK_ORDER[d.step], d.offers[0]);
    }
    expect(seen.has(first)).toBe(false);
  });
  it('les D20 sont dans [1,20] et le plus haut bannit en premier ; égalité = relance', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const d = play(seed);
      const last = d.dice[d.dice.length - 1].rolls;
      for (const r of d.dice) for (const v of r.rolls) expect(v >= 1 && v <= 20).toBe(true);
      expect(last[0]).not.toBe(last[1]);
      expect(d.firstBanner).toBe(last[0] > last[1] ? 0 : 1);
      for (const r of d.dice.slice(0, -1)) expect(r.rolls[0]).toBe(r.rolls[1]);
    }
  });
  it('les bans ne ciblent que l’équipe adverse ; au final 2 personnages par équipe', () => {
    const d = play(77);
    const first = d.firstBanner!;
    expect(draftActor(d)).toBe(first);
    expect(draftBan(d, first, d.picks[first][0])).not.toBeNull(); // son propre perso
    expect(draftBan(d, (1 - first) as 0 | 1, d.picks[first][0])).not.toBeNull(); // pas son tour
    expect(draftBan(d, first, d.picks[1 - first][0])).toBeNull();
    expect(draftActor(d)).toBe(1 - first);
    expect(draftBan(d, (1 - first) as 0 | 1, d.picks[first][1])).toBeNull();
    expect(d.phase).toBe('done');
    expect(d.teams![0].length).toBe(2);
    expect(d.teams![1].length).toBe(2);
    expect(d.bans.map((b) => b.by)).toEqual([first, 1 - first]);
  });
  it('les picks sont strictement alternés : J1, J2, J1, J2, J1, J2', () => {
    expect(PICK_ORDER).toEqual([0, 1, 0, 1, 0, 1]);
    const d = createDraft(5, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']);
    const who: number[] = [];
    while (d.phase === 'pick') { who.push(draftActor(d)!); draftPick(d, PICK_ORDER[d.step], d.offers[0]); }
    expect(who).toEqual([0, 1, 0, 1, 0, 1]);
  });
});
