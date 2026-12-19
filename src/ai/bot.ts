import { GameCore } from '../net/core';
import { Session } from '../net/session';
import type { Transport } from '../net/transport';
import { chooseActions } from './ai';
import { enemiesOf } from '../engine';
import { draftActor } from '../draft/draft';
import { MODES } from '../draft/modes';
import type { ModeId } from '../draft/modes';

/**
 * Adversaire contrôlé par l'IA. C'est un VRAI pair du protocole (même GameCore, même
 * validation) : le mode entraînement exerce donc exactement le code du multijoueur.
 */
export class Bot {
  readonly core: GameCore;
  readonly session: Session;
  private rng: { rng: number };
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(transport: Transport, seed = (Math.random() * 2 ** 32) >>> 0, private delay = 500, role = 1, autoStart = true, mode: ModeId = '1v1') {
    this.core = new GameCore(role, undefined, mode);
    this.rng = { rng: seed };
    this.session = new Session(this.core, transport);
    this.core.onChange = () => {
      this.session.flush();
      this.schedule();
    };
    if (autoStart) this.session.start();
  }

  private schedule(): void {
    if (this.timer || this.core.fault || this.core.phase === 'over') return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.act();
    }, this.delay);
  }

  private act(): void {
    const c = this.core;
    const me = c.me;
    if (c.phase === 'draft' && c.draft) {
      const d = c.draft;
      if (draftActor(d) !== me) return;
      if (d.phase === 'pick') {
        const choice = d.offers[Math.floor(Math.abs(Math.sin(this.rng.rng++)) * d.offers.length) % d.offers.length];
        c.pick(choice);
      } else if (d.phase === 'ban') {
        const t = d.picks[MODES[d.mode].banTarget(me)];
        c.ban(t[Math.floor(Math.abs(Math.sin(this.rng.rng++)) * t.length) % t.length]);
      }
      this.session.flush();
    } else if (c.phase === 'battle' && c.battle && !c.hasCommitted()) {
      const acts = chooseActions(c.battle, me, this.rng);
      c.submitActions(acts);
      this.session.flush();
    }
  }
  /** Utilisé par les tests : joue sans délai jusqu'à stabilité. */
  kick(): void {
    this.act();
  }
}
void enemiesOf;
