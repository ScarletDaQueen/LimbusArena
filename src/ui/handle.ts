import { useEffect, useState } from 'react';
import { localSkinMap } from '../net/account';
import { Bot } from '../ai/bot';
import { GameCore } from '../net/core';
import { Session, loadSaved } from '../net/session';
import { LoopbackTransport } from '../net/transport';
import { MODES } from '../draft/modes';
import { SupabaseTransport } from '../net/supabaseTransport';
import type { PlayerId } from '../engine';
import type { ModeId } from '../draft/modes';

export interface Handle {
  mode: 'training' | 'online';
  core: GameCore;
  session: Session;
  me: PlayerId;
  code?: string;
  transport?: SupabaseTransport;
  /** Tous les autres joueurs sont présents. */
  peerPresent: boolean;
  /** Nombre d'AUTRES joueurs présents. */
  others: number;
  close(): void;
}

export function startTraining(teams?: string[][], mode: ModeId = '1v1'): Handle {
  const n = MODES[mode].players;
  const ts = LoopbackTransport.mesh(n);
  const core = new GameCore(0, undefined, mode);
  core.mySkins = localSkinMap();
  const session = new Session(core, ts[0]);
  const bots = ts.slice(1).map((tr, i) => new Bot(tr, undefined, 700, i + 1, !teams, mode));
  const h: Handle = { mode: 'training', core, session, me: 0, peerPresent: true, others: n - 1, close: () => { ts.forEach((x) => x.close()); void bots; } };
  if (teams) {
    // Labo de test : combat direct avec les équipes choisies (tous les pairs partagent la même graine).
    const seed = (Math.random() * 2 ** 32) >>> 0;
    core.devStart(teams, seed); bots.forEach((b) => b.core.devStart(teams, seed));
    setTimeout(() => bots.forEach((b) => b.kick()), 300);
  } else session.start();
  return h;
}

export function clientId(): string {
  try {
    let id = localStorage.getItem('limbus:client');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('limbus:client', id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function startOnline(code: string, role: PlayerId, transport: SupabaseTransport, mode: ModeId = '1v1'): Handle {
  const core = new GameCore(role, undefined, mode);
  core.mySkins = localSkinMap();
  const key = `limbus:game:${code}:${role}`;
  const session = new Session(core, transport, key);
  const restored = loadSaved(core, key);
  const h: Handle = { mode: 'online', core, session, me: role, code, transport, peerPresent: false, others: 0, close: () => transport.close() };
  transport.onPeer = (n) => { h.others = n; h.peerPresent = n >= core.n - 1; session.notify(); };
  transport.onStatus = () => session.notify();
  if (!restored) session.start();
  else session.flush();
  return h;
}

export function clearSaved(code: string, role: PlayerId): void {
  try { localStorage.removeItem(`limbus:game:${code}:${role}`); } catch { /* ignore */ }
}

/** Force un rendu à chaque changement du jeu. */
export function useGame(h: Handle | null): void {
  const [, set] = useState(0);
  useEffect(() => (h ? h.session.subscribe(() => set((x) => x + 1)) : undefined), [h]);
}
