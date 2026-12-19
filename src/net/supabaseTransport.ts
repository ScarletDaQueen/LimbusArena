import { createClient } from '@supabase/supabase-js';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Envelope } from './core';
import type { Transport } from './transport';
import { MODES, isModeId } from '../draft/modes';
import type { ModeId } from '../draft/modes';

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

export type JoinResult = { ok: true; transport: SupabaseTransport; role: number; mode: ModeId } | { ok: false; error: string };

interface PresenceMeta { role: number; mode?: string; at?: number }

export class SupabaseTransport implements Transport {
  private cb: ((e: Envelope) => void) | null = null;
  private join: (() => void) | null = null;
  private leave: (() => void) | null = null;
  private sync: ((n: number) => void) | null = null;
  private others = 0;
  status: 'connecting' | 'online' | 'offline' = 'connecting';
  onStatus: (() => void) | null = null;
  /** Nombre d'AUTRES joueurs présents dans le salon. */
  onPeer: ((others: number) => void) | null = null;
  private channel: RealtimeChannel;

  private constructor(readonly code: string, public role: number, readonly clientId: string) {
    this.channel = getClient().channel(`limbus-arena:${code}`, {
      config: { broadcast: { self: false }, presence: { key: clientId } },
    });
  }

  /**
   * Se connecte au salon.
   *  - role = 0 et `mode` fourni : on CRÉE le salon (l'hôte annonce le mode dans sa présence).
   *  - role = null : on REJOINT ; le mode est lu chez l'hôte et on prend la première place libre.
   *  - role = n et `mode` fourni : reconnexion à sa place.
   */
  static async connect(code: string, role: number | null, clientId: string, mode?: ModeId): Promise<JoinResult> {
    if (!supabaseConfigured()) return { ok: false, error: 'Supabase n’est pas configuré (voir docs/SUPABASE.md).' };
    const t = new SupabaseTransport(code, role ?? -1, clientId);
    const ch = t.channel;
    ch.on('broadcast', { event: 'env' }, ({ payload }) => {
      const env = payload?.env as Envelope | undefined;
      if (env && env.from !== t.role) t.cb?.(env);
    });
    ch.on('broadcast', { event: 'sync' }, ({ payload }) => {
      if (payload && payload.to === t.role) t.sync?.(Number(payload.have) || 0);
    });
    const metas = (): { key: string; m: PresenceMeta }[] => Object.entries(ch.presenceState() as Record<string, PresenceMeta[]>).flatMap(([key, arr]) => (arr[0] ? [{ key, m: arr[0] }] : []));
    ch.on('presence', { event: 'sync' }, () => {
      if (t.role < 0) return;
      const n = metas().filter((x) => x.key !== clientId).length;
      if (n > t.others) t.join?.();
      if (n < t.others) t.leave?.();
      t.others = n;
      t.onPeer?.(n);
    });
    return new Promise<JoinResult>((resolve) => {
      let settled = false;
      const fail = (error: string) => { if (settled) return; settled = true; clearTimeout(timeout); void ch.unsubscribe(); resolve({ ok: false, error }); };
      const timeout = setTimeout(() => fail('Connexion à Supabase impossible (délai dépassé).'), 12000);
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          if (role === null) {
            // Rejoindre : on regarde d'abord qui est là (hôte = rôle 0) sans s'annoncer.
            await new Promise((r) => setTimeout(r, 700));
            const host = metas().find((x) => x.m.role === 0);
            if (!host || !isModeId(host.m.mode)) return fail('Salon introuvable (l’hôte doit être connecté).');
            const md = MODES[host.m.mode];
            const taken = new Set(metas().map((x) => x.m.role));
            let free = -1;
            for (let r = 1; r < md.players; r++) if (!taken.has(r)) { free = r; break; }
            if (free < 0) return fail('Salon plein.');
            t.role = free;
            await ch.track({ role: free, at: Date.now() } satisfies PresenceMeta);
            await new Promise((r) => setTimeout(r, 600));
            // Deux joueurs sur la même place : le plus petit identifiant la garde.
            const dup = metas().filter((x) => x.m.role === free && x.key !== clientId && x.key < clientId);
            if (dup.length) return fail('Place prise au même moment, réessaie.');
            settled = true; clearTimeout(timeout);
            t.others = metas().filter((x) => x.key !== clientId).length;
            t.status = 'online'; t.onStatus?.();
            resolve({ ok: true, transport: t, role: free, mode: host.m.mode });
          } else {
            const md = MODES[mode ?? '1v1'];
            await ch.track({ role, mode: md.id, at: Date.now() } satisfies PresenceMeta);
            await new Promise((r) => setTimeout(r, 600));
            if (metas().some((x) => x.m.role === role && x.key !== clientId)) return fail('Cette place est déjà occupée.');
            settled = true; clearTimeout(timeout);
            t.others = metas().filter((x) => x.key !== clientId).length;
            t.status = 'online'; t.onStatus?.();
            resolve({ ok: true, transport: t, role, mode: md.id });
          }
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          t.status = 'offline';
          t.onStatus?.();
          fail('Erreur de canal Realtime.');
        }
      });
    });
  }

  send(env: Envelope): void {
    void this.channel.send({ type: 'broadcast', event: 'env', payload: { env } });
  }
  requestSync(peer: number, have: number): void {
    void this.channel.send({ type: 'broadcast', event: 'sync', payload: { to: peer, have } });
  }
  onMessage(cb: (e: Envelope) => void): void { this.cb = cb; }
  onPeerJoin(cb: () => void): void { this.join = cb; }
  onPeerLeave(cb: () => void): void { this.leave = cb; }
  onSyncRequest(cb: (n: number) => void): void { this.sync = cb; }
  close(): void { void this.channel.unsubscribe(); }
}
