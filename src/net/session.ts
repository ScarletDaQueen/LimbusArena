import { GameCore } from './core';
import type { Envelope } from './core';
import type { Transport } from './transport';

/** Relie un GameCore à un Transport : envoi, réception, resynchronisation. */
export class Session {
  private listeners = new Set<() => void>();
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  notify(): void {
    this.listeners.forEach((f) => f());
  }

  constructor(readonly core: GameCore, readonly transport: Transport, private storageKey?: string) {
    transport.onMessage((env) => this.handle(env));
    transport.onSyncRequest((have) => this.sendSince(have));
    transport.onPeerJoin(() => {
      // Le pair (re)vient : on lui demande ce qui nous manque et on lui renvoie notre historique.
      for (let p = 0; p < this.core.n; p++) if (p !== this.core.me) transport.requestSync(p, this.core.nextRecv[p]);
    });
    core.onChange = () => {
      this.flush();
      this.listeners.forEach((f) => f());
    };
  }

  private handle(env: Envelope): void {
    const r = this.core.receive(env);
    if (r === 'gap') this.transport.requestSync(env.from, this.core.nextRecv[env.from]);
    this.flush();
    this.listeners.forEach((f) => f());
  }

  private sendSince(have: number): void {
    for (const e of this.core.sentSince(have)) this.transport.send(e);
  }

  flush(): void {
    for (const e of this.core.drainOutbox()) this.transport.send(e);
    this.persist();
  }

  start(): void {
    this.core.start();
    this.flush();
  }

  private persist(): void {
    if (!this.storageKey) return;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ journal: this.core.journal, secrets: this.core.exportSecrets() }));
    } catch { /* stockage indisponible */ }
  }
}

/** Reprend une partie sauvegardée (rechargement de la page). */
export function loadSaved(core: GameCore, key: string): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    core.restore(JSON.parse(raw));
    return true;
  } catch {
    return false;
  }
}
