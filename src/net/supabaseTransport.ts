import { createClient } from '@supabase/supabase-js';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Envelope } from './core';
import type { Transport } from './transport';

// Aucune table n'est nécessaire : on n'utilise que Realtime Broadcast + Presence.
// Seule la clé PUBLIQUE (anon) est utilisée. Ne jamais mettre de service_role key dans le client.
const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = (): boolean => !!URL && !!KEY && !URL.includes('xxxxxxxx');

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient { return getClient(); }
function getClient(): SupabaseClient {
  if (!client) client = createClient(URL!, KEY!, { realtime: { params: { eventsPerSecond: 20 } } });
  return client;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newRoomCode(): string {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return [...a].map((x) => ALPHABET[x % ALPHABET.length]).join('');
}

export type JoinResult = { ok: true; transport: SupabaseTransport } | { ok: false; error: string };

export class SupabaseTransport implements Transport {
  private cb: ((e: Envelope) => void) | null = null;
  private join: (() => void) | null = null;
  private leave: (() => void) | null = null;
  private sync: ((n: number) => void) | null = null;
  private peerPresent = false;
  status: 'connecting' | 'online' | 'offline' = 'connecting';
  onStatus: (() => void) | null = null;
  onPeer: ((present: boolean) => void) | null = null;
  private channel: RealtimeChannel;

  private constructor(readonly code: string, readonly role: 0 | 1, readonly clientId: string) {
    this.channel = getClient().channel(`limbus-arena:${code}`, {
      config: { broadcast: { self: false }, presence: { key: clientId } },
    });
  }

  /** Se connecte au salon. Refuse si deux autres clients sont déjà présents (salon plein). */
  static async connect(code: string, role: 0 | 1, clientId: string): Promise<JoinResult> {
    if (!supabaseConfigured()) return { ok: false, error: 'Supabase n’est pas configuré (voir docs/SUPABASE.md).' };
    const t = new SupabaseTransport(code, role, clientId);
    const ch = t.channel;
    ch.on('broadcast', { event: 'env' }, ({ payload }) => {
      if (payload && payload.to === t.role) t.cb?.(payload.env as Envelope);
    });
    ch.on('broadcast', { event: 'sync' }, ({ payload }) => {
      if (payload && payload.to === t.role) t.sync?.(Number(payload.have) || 0);
    });
    ch.on('presence', { event: 'sync' }, () => {
      const others = Object.keys(ch.presenceState()).filter((k) => k !== clientId);
      const present = others.length > 0;
      if (present && !t.peerPresent) t.join?.();
      if (!present && t.peerPresent) t.leave?.();
      t.peerPresent = present;
      t.onPeer?.(present);
    });
    return new Promise<JoinResult>((resolve) => {
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'Connexion à Supabase impossible (délai dépassé).' });
        }
      }, 10000);
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await ch.track({ role });
          // Vérifie le nombre de clients présents (après un court délai de synchro).
          setTimeout(() => {
            if (settled) return;
            const keys = Object.keys(ch.presenceState());
            const others = keys.filter((k) => k !== clientId);
            if (others.length >= 2) {
              settled = true;
              clearTimeout(timeout);
              void ch.unsubscribe();
              resolve({ ok: false, error: 'Salon plein.' });
              return;
            }
            settled = true;
            clearTimeout(timeout);
            t.status = 'online';
            t.onStatus?.();
            resolve({ ok: true, transport: t });
          }, 600);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          t.status = 'offline';
          t.onStatus?.();
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve({ ok: false, error: 'Erreur de canal Realtime.' });
          }
        }
      });
    });
  }

  private get peerRole(): 0 | 1 {
    return (1 - this.role) as 0 | 1;
  }
  send(env: Envelope): void {
    void this.channel.send({ type: 'broadcast', event: 'env', payload: { to: this.peerRole, env } });
  }
  requestSync(have: number): void {
    void this.channel.send({ type: 'broadcast', event: 'sync', payload: { to: this.peerRole, have } });
  }
  onMessage(cb: (e: Envelope) => void): void { this.cb = cb; }
  onPeerJoin(cb: () => void): void { this.join = cb; }
  onPeerLeave(cb: () => void): void { this.leave = cb; }
  onSyncRequest(cb: (n: number) => void): void { this.sync = cb; }
  close(): void { void this.channel.unsubscribe(); }
}
