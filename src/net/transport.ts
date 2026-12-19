import type { Envelope } from './core';

export interface Transport {
  send(env: Envelope): void;
  onMessage(cb: (env: Envelope) => void): void;
  /** Le pair vient de se (re)connecter : l'appelant doit lui renvoyer ce qui lui manque. */
  onPeerJoin(cb: () => void): void;
  onPeerLeave(cb: () => void): void;
  onSyncRequest(cb: (have: number) => void): void;
  /** Demande au joueur `peer` de renvoyer ses messages à partir du n° `have`. */
  requestSync(peer: number, have: number): void;
  close(): void;
}

/** Transport en mémoire (entraînement contre le bot, et tests de synchronisation). Maillage complet : N joueurs possibles. */
export class LoopbackTransport implements Transport {
  peers = new Map<number, LoopbackTransport>();
  role = 0;
  private cb: ((e: Envelope) => void) | null = null;
  private sync: ((n: number) => void) | null = null;
  private join: (() => void) | null = null;
  private leave: (() => void) | null = null;
  /** Si défini, les messages sont livrés après ce délai (ms) ; sinon en microtâche. */
  delay = 0;
  /** Simule une coupure : les messages sont perdus. */
  offline = false;

  static mesh(n: number): LoopbackTransport[] {
    const ts = Array.from({ length: n }, (_, i) => { const t = new LoopbackTransport(); t.role = i; return t; });
    for (const a of ts) for (const b of ts) if (a !== b) a.peers.set(b.role, b);
    return ts;
  }
  static pair(): [LoopbackTransport, LoopbackTransport] {
    const [a, b] = LoopbackTransport.mesh(2);
    return [a, b];
  }
  /** Premier pair (compat. tests 1v1). */
  get peer(): LoopbackTransport | null { return this.peers.values().next().value ?? null; }
  send(env: Envelope): void {
    for (const p of this.peers.values()) {
      if (this.offline || p.offline) continue;
      const run = () => p.cb?.(structuredClone(env));
      if (this.delay) setTimeout(run, this.delay);
      else queueMicrotask(run);
    }
  }
  onMessage(cb: (e: Envelope) => void): void { this.cb = cb; }
  onPeerJoin(cb: () => void): void { this.join = cb; }
  onPeerLeave(cb: () => void): void { this.leave = cb; }
  onSyncRequest(cb: (n: number) => void): void { this.sync = cb; }
  requestSync(peer: number, have: number): void {
    const p = this.peers.get(peer);
    if (p && !this.offline && !p.offline) queueMicrotask(() => p.sync?.(have));
  }
  /** Déclenche manuellement les événements de présence (tests). */
  firePeerJoin(): void { this.join?.(); }
  firePeerLeave(): void { this.leave?.(); }
  close(): void { this.peers.clear(); }
}
