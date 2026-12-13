import { describe, expect, it } from 'vitest';
import { GameCore, hashState } from '../src/net/core';
import type { Envelope } from '../src/net/core';
import { LoopbackTransport } from '../src/net/transport';
import { Session } from '../src/net/session';
import { Bot } from '../src/ai/bot';
import { chooseActions } from '../src/ai/ai';
import { draftActor } from '../src/draft/draft';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function settle(n = 6) { for (let i = 0; i < n; i++) await tick(0); }

/** Joue une partie entière entre deux « humains » scriptés. */
async function playHumans(mid?: (a: GameCore, b: GameCore, ta: LoopbackTransport, tb: LoopbackTransport) => Promise<void>) {
  const [ta, tb] = LoopbackTransport.pair();
  const A = new GameCore(0), B = new GameCore(1);
  const sa = new Session(A, ta), sb = new Session(B, tb);
  sa.start(); sb.start();
  await settle();
  const rng = { rng: 11 };
  let guard = 0;
  while (A.phase !== 'over' && B.phase !== 'over' && guard++ < 400) {
    for (const [core, s] of [[A, sa], [B, sb]] as const) {
      if (core.fault) throw new Error(core.fault);
      if (core.phase === 'draft' && core.draft && draftActor(core.draft) === core.me) {
        const d = core.draft;
        if (d.phase === 'pick') core.pick(d.offers[0]);
        else core.ban(d.picks[1 - core.me][0]);
        s.flush();
      } else if (core.phase === 'battle' && core.battle && !core.hasCommitted()) {
        core.submitActions(chooseActions(core.battle, core.me, rng));
        s.flush();
      }
    }
    await settle(3);
    if (mid) await mid(A, B, ta, tb);
  }
  return { A, B };
}

describe('Synchronisation entre deux joueurs', () => {
  it('deux clients terminent la même partie avec le même résultat et le même état', async () => {
    const { A, B } = await playHumans();
    expect(A.fault).toBeNull();
    expect(B.fault).toBeNull();
    expect(A.phase).toBe('over');
    expect(A.battle!.winner).toBe(B.battle!.winner);
    expect(hashState(A.battle!)).toBe(hashState(B.battle!));
    expect(A.draft!.teams).toEqual(B.draft!.teams);
  });

  it('une graine commune est dérivée des deux contributions', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const A = new GameCore(0), B = new GameCore(1);
    const sa = new Session(A, ta), sb = new Session(B, tb);
    sa.start(); sb.start();
    await settle();
    expect(A.seed).not.toBeNull();
    expect(A.seed).toBe(B.seed);
  });

  it('refuse un pick hors tour ou invalide (côté joueur et côté pair)', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const A = new GameCore(0), B = new GameCore(1);
    const sa = new Session(A, ta), sb = new Session(B, tb);
    sa.start(); sb.start();
    await settle();
    const first = A.draft!.offers.length ? 0 : 1;
    void first;
    const actor = draftActor(A.draft!)!;
    const wrong = actor === 0 ? B : A;
    expect(wrong.pick(wrong.draft!.offers[0] ?? A.draft!.offers[0])).not.toBeNull();
    // un pair malveillant envoie un pick non proposé : fault côté victime
    const evil = actor === 0 ? A : B;
    const victim = actor === 0 ? B : A;
    const env: Envelope = { from: evil.me, n: evil.sent.length, msg: { t: 'pick', c: 'inconnu' } };
    victim.receive(env);
    expect(victim.fault).toMatch(/invalide/);
  });

  it('détecte des actions qui ne correspondent pas à l’engagement (triche)', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const A = new GameCore(0), B = new GameCore(1);
    const sa = new Session(A, ta), sb = new Session(B, tb);
    sa.start(); sb.start();
    await settle();
    const rng = { rng: 3 };
    // draft rapide
    for (let i = 0; i < 20 && A.phase === 'draft'; i++) {
      for (const [c, s] of [[A, sa], [B, sb]] as const) {
        if (c.draft && draftActor(c.draft) === c.me) {
          const d = c.draft;
          if (d.phase === 'pick') c.pick(d.offers[0]); else c.ban(d.picks[1 - c.me][0]);
          s.flush();
        }
      }
      await settle(3);
    }
    expect(A.phase).toBe('battle');
    B.submitActions(chooseActions(B.battle!, 1, rng));
    sb.flush();
    A.submitActions(chooseActions(A.battle!, 0, rng));
    // A révèle automatiquement. On forge ensuite un reveal falsifié de B : mêmes nonces inconnus -> hash différent
    sa.flush();
    await settle();
    const forged: Envelope = { from: 1, n: B.sent.length + 5, msg: { t: 'reveal', turn: 1, actions: [], nonce: 'x' } };
    A.nextRecv[1] = forged.n;
    A.receive(forged);
    expect(A.fault).not.toBeNull();
  });

  it('une désynchronisation d’état est détectée via le hash de commit', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const A = new GameCore(0), B = new GameCore(1);
    const sa = new Session(A, ta), sb = new Session(B, tb);
    sa.start(); sb.start();
    await settle();
    for (let i = 0; i < 20 && A.phase === 'draft'; i++) {
      for (const [c, s] of [[A, sa], [B, sb]] as const) {
        if (c.draft && draftActor(c.draft) === c.me) {
          const d = c.draft;
          if (d.phase === 'pick') c.pick(d.offers[0]); else c.ban(d.picks[1 - c.me][0]);
          s.flush();
        }
      }
      await settle(3);
    }
    // B triche : modifie ses PV localement avant de s'engager
    B.battle!.units[0].hp = 1;
    B.submitActions(chooseActions(B.battle!, 1, { rng: 1 }));
    sb.flush();
    await settle();
    A.submitActions(chooseActions(A.battle!, 0, { rng: 1 }));
    expect(A.fault).toMatch(/DÉSYNCHRONISATION/);
  });

  it('reprend après une coupure réseau (messages perdus puis resynchronisés)', async () => {
    let cut = false;
    const { A, B } = await playHumans(async (a, b, ta, tb) => {
      if (!cut && a.phase === 'battle' && a.battle!.turn === 2) {
        cut = true;
        ta.offline = true; tb.offline = true;
        // pendant la coupure, les deux joueurs jouent : leurs messages sont perdus
        await settle(2);
        ta.offline = false; tb.offline = false;
        ta.firePeerJoin(); tb.firePeerJoin();
        await settle(4);
      }
    });
    expect(A.fault).toBeNull();
    expect(B.fault).toBeNull();
    expect(hashState(A.battle!)).toBe(hashState(B.battle!));
  });

  it('une partie contre le bot (entraînement) se déroule jusqu’au bout via le même protocole', async () => {
    const [ta, tb] = LoopbackTransport.pair();
    const A = new GameCore(0);
    const sa = new Session(A, ta);
    const bot = new Bot(tb, 1234, 0);
    sa.start();
    const rng = { rng: 2 };
    for (let i = 0; i < 600 && A.phase !== 'over'; i++) {
      if (A.fault) throw new Error(A.fault);
      if (A.phase === 'draft' && A.draft && draftActor(A.draft) === 0) {
        const d = A.draft;
        if (d.phase === 'pick') A.pick(d.offers[1]); else A.ban(d.picks[1][0]);
        sa.flush();
      } else if (A.phase === 'battle' && !A.hasCommitted()) {
        A.submitActions(chooseActions(A.battle!, 0, rng));
        sa.flush();
      }
      await tick(1);
    }
    expect(A.phase).toBe('over');
    expect(bot.core.phase).toBe('over');
    expect(hashState(A.battle!)).toBe(hashState(bot.core.battle!));
  });

  it('une page rechargée reprend la partie depuis son journal', async () => {
    const { A } = await playHumans(async () => undefined);
    // reconstruit un client depuis le journal et le compare
    const clone = new GameCore(0);
    clone.restore({ journal: A.journal, secrets: A.exportSecrets() });
    expect(clone.fault).toBeNull();
    expect(clone.phase).toBe(A.phase);
    expect(hashState(clone.battle!)).toBe(hashState(A.battle!));
  });
});
