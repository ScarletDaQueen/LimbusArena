import { describe, expect, it } from 'vitest';
import { GameCore, hashState } from '../src/net/core';
import { LoopbackTransport } from '../src/net/transport';
import { Session } from '../src/net/session';
import { chooseActions } from '../src/ai/ai';
import { draftActor } from '../src/draft/draft';
import { MODES, MODE_LIST } from '../src/draft/modes';
import type { ModeId } from '../src/draft/modes';

const tick = () => new Promise((r) => setTimeout(r, 0));

async function play(modeId: ModeId, quitter?: { player: number; atTurn: number }) {
  const m = MODES[modeId];
  const ts = LoopbackTransport.mesh(m.players);
  const cores = ts.map((_, i) => new GameCore(i, undefined, modeId));
  const sess = cores.map((c, i) => new Session(c, ts[i]));
  sess.forEach((s) => s.start());
  for (let i = 0; i < 6; i++) await tick();
  const rng = { rng: 5 };
  let guard = 0;
  const done = () => cores.filter((c) => !(quitter && c.me === quitter.player)).every((c) => (c.phase as string) === 'over');
  let quit = false;
  while (!done() && guard++ < 600) {
    for (const [i, c] of cores.entries()) {
      if (c.fault) throw new Error(`J${i + 1}: ${c.fault}`);
      if (c.phase === 'draft' && c.draft && draftActor(c.draft) === c.me) {
        const d = c.draft;
        if (d.phase === 'pick') c.pick(d.offers[0]);
        else c.ban(d.picks[m.banTarget(c.me)].find((x) => !d.bans.some((b) => b.target === x))!);
        sess[i].flush();
      } else if (c.phase === 'battle' && c.battle) {
        if (quitter && !quit && c.me === quitter.player && c.battle.turn >= quitter.atTurn) { c.forfeit(); sess[i].flush(); quit = true; continue; }
        if (!c.hasCommitted() && c.battle.units.some((u) => u.owner === c.me && u.alive) && !(quit && c.me === quitter!.player)) { c.submitActions(chooseActions(c.battle, c.me, rng)); sess[i].flush(); }
      }
    }
    for (let k = 0; k < 4; k++) await tick();
  }
  return cores;
}

describe('Modes à plusieurs joueurs', () => {
  for (const m of MODE_LIST) {
    it(`${m.label} : tous les clients finissent avec le même état`, async () => {
      const cores = await play(m.id);
      for (const c of cores) { expect(c.fault).toBeNull(); expect(c.phase).toBe('over'); }
      const h = hashState(cores[0].battle!);
      for (const c of cores) expect(hashState(c.battle!)).toBe(h);
      const d = cores[0].draft!;
      expect(d.teams!.length).toBe(m.players);
      expect(d.teams!.every((t) => t.length === (m.id === '2v2' ? 1 : 2))).toBe(true);
      const w = cores[0].battle!.winner;
      expect(w === 'draw' || (typeof w === 'number' && w < new Set(m.teamOf).size)).toBe(true);
    }, 30000);
  }
  it('1v1v1 : un joueur qui abandonne est éliminé, la partie continue', async () => {
    const cores = await play('ffa3', { player: 2, atTurn: 2 });
    const rest = cores.filter((c) => c.me !== 2);
    for (const c of rest) { expect(c.fault).toBeNull(); expect(c.phase).toBe('over'); }
    const h = hashState(rest[0].battle!);
    for (const c of rest) expect(hashState(c.battle!)).toBe(h);
    expect(rest[0].battle!.units.filter((u) => u.owner === 2).every((u) => !u.alive)).toBe(true);
  }, 30000);
});
