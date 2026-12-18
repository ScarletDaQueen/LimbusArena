import { useEffect, useState } from 'react';
import { localSkinMap } from '../net/account';
import { Bot } from '../ai/bot';
import { GameCore } from '../net/core';
import { Session, loadSaved } from '../net/session';
import { LoopbackTransport } from '../net/transport';
import { SupabaseTransport } from '../net/supabaseTransport';
import type { PlayerId } from '../engine';

export interface Handle {
  mode: 'training' | 'online';
  core: GameCore;
  session: Session;
  me: PlayerId;
  code?: string;
  transport?: SupabaseTransport;
  peerPresent: boolean;
  close(): void;
}

export function startTraining(): Handle {
  const [ta, tb] = LoopbackTransport.pair();
  const core = new GameCore(0);
  core.mySkins = localSkinMap();
  const session = new Session(core, ta);
  const bot = new Bot(tb, undefined, 700);
  const h: Handle = { mode: 'training', core, session, me: 0, peerPresent: true, close: () => { ta.close(); tb.close(); void bot; } };
  session.start();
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

export function startOnline(code: string, role: PlayerId, transport: SupabaseTransport): Handle {
  const core = new GameCore(role);
  core.mySkins = localSkinMap();
  const key = `limbus:game:${code}:${role}`;
  const session = new Session(core, transport, key);
  const restored = loadSaved(core, key);
  const h: Handle = { mode: 'online', core, session, me: role, code, transport, peerPresent: false, close: () => transport.close() };
  transport.onPeer = (p) => { h.peerPresent = p; session.notify(); };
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
