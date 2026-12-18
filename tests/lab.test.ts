import { describe, expect, it } from 'vitest';
import { GameCore } from '../src/net/core';
import { Session } from '../src/net/session';
import { Bot } from '../src/ai/bot';
import { LoopbackTransport } from '../src/net/transport';
import { chooseActions } from '../src/ai/ai';

describe('Labo de test (combat direct, équipes libres)', () => {
  it('lance un combat avec des persos choisis et le joue jusqu\'au bout, sans désynchronisation', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const core = new GameCore(0); const session = new Session(core, ta);
    const bot = new Bot(tb, 7, 0, 1, false);
    const teams: [string[], string[]] = [['teto', 'miku'], ['ironmouse', 'ironmouse']];
    core.devStart(teams, 123); bot.core.devStart(teams, 123);
    expect(core.battle!.units.map((u) => u.charId)).toEqual(['teto', 'miku', 'ironmouse', 'ironmouse']);
    expect(core.draft?.teams).toEqual(teams); // l'UI lit core.draft.picks / teams
    const rng = { rng: 5 };
    for (let i = 0; i < 200 && core.phase === 'battle'; i++) { if (!core.hasCommitted()) { core.submitActions(chooseActions(core.battle!, 0, rng)); session.flush(); } bot.kick(); await new Promise((r) => setTimeout(r, 0)); }
    expect(core.fault).toBeNull();
    expect(core.phase).toBe('over');
  });
});
