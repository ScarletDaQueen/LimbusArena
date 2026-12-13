import type { Envelope } from './core';

export interface Transport {
  send(env: Envelope): void;
  onMessage(cb: (env: Envelope) => void): void;
  /** Le pair vient de se (re)connecter : l'appelant doit lui renvoyer ce qui lui manque. */
  onPeerJoin(cb: () => void): void;
  onPeerLeave(cb: () => void): void;
  onSyncRequest(cb: (have: number) => void): void;
  requestSync(have: number): void;
  close(): void;
}

/** Transport en mémoire (entraînement contre le bot, et tests de synchronisation). */
export class LoopbackTransport implements Transport {
  peer: LoopbackTransport | null = null;
  private cb: ((e: Envelope) => void) | null = null;
  private sync: ((n: number) => void) | null = null;
  private join: (() => void) | null = null;
  private leave: (() => void) | null = null;
  /** Si défini, les messages sont livrés après ce délai (ms) ; sinon en microtâche. */
  delay = 0;
  /** Simule une coupure : les messages sont perdus. */
  offline = false;

  static pair(): [LoopbackTransport, LoopbackTransport] {
    const a = new LoopbackTransport();
    const b = new LoopbackTransport();
    a.peer = b;
    b.peer = a;
    return [a, b];
  }
  send(env: Envelope): void {
    const p = this.peer;
    if (!p || this.offline || p.offline) return;
    const run = () => p.cb?.(structuredClone(env));
    if (this.delay) setTimeout(run, this.delay);
    else queueMicrotask(run);
  }
  onMessage(cb: (e: Envelope) => void): void { this.cb = cb; }
  onPeerJoin(cb: () => void): void { this.join = cb; }
  onPeerLeave(cb: () => void): void { this.leave = cb; }
  onSyncRequest(cb: (n: number) => void): void { this.sync = cb; }
  requestSync(have: number): void {
    const p = this.peer;
    if (p && !this.offline && !p.offline) queueMicrotask(() => p.sync?.(have));
  }
  /** Déclenche manuellement les événements de présence (tests). */
  firePeerJoin(): void { this.join?.(); }
  firePeerLeave(): void { this.leave?.(); }
  close(): void { this.peer = null; }
}
