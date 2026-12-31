import { useEffect, useMemo, useState } from 'react';
import { SKINS, SKIN_ITEMS } from '../data/skins';
import { getSupabase, supabaseConfigured } from './supabaseTransport';
import { USERNAME_RE } from '../data/profile';

export interface Profile {
  id: string; username: string; avatar: string; phrase_id: string | null; phrase_word: string | null;
  favorites: string[]; pick_counts: Record<string, number>; games_played: number; online_games: number; created_at: string;
  exp: number; enk: number; enk_at: string; enk_modules: number; radio: Record<string, string>; skins: Record<string, string>; deco: string | null;
}
type State = { status: 'loading' | 'out' | 'in'; profile: Profile | null };
let state: State = { status: supabaseConfigured() ? 'loading' : 'out', profile: null };
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

const COLS = 'id,username,avatar,phrase_id,phrase_word,favorites,pick_counts,games_played,online_games,created_at,exp,enk,enk_at,enk_modules,radio,skins,deco';
// E-mail interne (jamais affiché) : adresse du créateur avec « +pseudo » ; Gmail la traite comme sa boîte, Supabase l'accepte.
const [MAIL_USER, MAIL_DOMAIN] = 'scarletdaqueen2@gmail.com'.split('@');
const email = (u: string) => `${MAIL_USER}+${u.toLowerCase()}@${MAIL_DOMAIN}`;

async function loadProfile(): Promise<void> {
  const sb = getSupabase();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { set({ status: 'out', profile: null }); return; }
  const { data } = await sb.from('profiles').select(COLS).eq('id', session.user.id).maybeSingle();
  set(data ? { status: 'in', profile: data as Profile } : { status: 'out', profile: null });
}
if (supabaseConfigured()) {
  void loadProfile().catch(() => set({ status: 'out', profile: null }));
  getSupabase().auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') setTimeout(() => void loadProfile(), 0); });
}

export function useAccount(): State {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return state;
}

const fr = (m: string): string => {
  if (/invalid login/i.test(m)) return 'Pseudo ou mot de passe incorrect.';
  if (/already|registered|duplicate/i.test(m)) return 'Ce pseudo est déjà pris.';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Mot de passe trop court (6 caractères minimum).';
  if (/rate|too many/i.test(m)) return 'Trop de tentatives, réessaie dans un instant.';
  return m;
};

export async function register(username: string, password: string): Promise<string | null> {
  if (!USERNAME_RE.test(username)) return 'Pseudo : 3 à 16 caractères (lettres, chiffres, _ ou -).';
  if (password.length < 6) return 'Mot de passe trop court (6 caractères minimum).';
  const sb = getSupabase();
  const { data: free } = await sb.rpc('username_available', { p_username: username });
  if (free === false) return 'Ce pseudo est déjà pris.';
  const { data, error } = await sb.auth.signUp({ email: email(username), password, options: { data: { username } } });
  if (error) return fr(error.message);
  if (!data.session) return 'Compte créé, mais la confirmation par e-mail est activée sur le projet Supabase : désactive « Confirm email » (Authentication → Providers → Email).';
  await loadProfile();
  return null;
}
export async function login(username: string, password: string): Promise<string | null> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email(username.trim()), password });
  if (error) return fr(error.message);
  await loadProfile();
  return null;
}
export async function logout(): Promise<void> { await getSupabase().auth.signOut(); set({ status: 'out', profile: null }); }

export async function saveProfile(patch: Partial<Pick<Profile, 'avatar' | 'phrase_id' | 'phrase_word' | 'favorites' | 'radio'>>): Promise<string | null> {
  if (!state.profile) return 'Non connecté.';
  const { error } = await getSupabase().from('profiles').update(patch).eq('id', state.profile.id);
  if (error) return error.message;
  set({ ...state, profile: { ...state.profile, ...patch } });
  return null;
}

/** +1 partie et +1 pick par personnage joué (sans effet si non connecté). */
export async function recordGame(picks: string[], online: boolean): Promise<void> {
  if (!state.profile) return;
  try { await getSupabase().rpc('record_game', { p_picks: picks, p_online: online }); await loadProfile(); } catch { /* stats non essentielles */ }
}

/** Enkephalin : le serveur crédite +1 / 5 min (même hors ligne) ; on resynchronise le profil. */
export async function syncEnk(): Promise<void> {
  if (!state.profile) return;
  try { await getSupabase().rpc('sync_enk'); await loadProfile(); } catch { /* non essentiel */ }
}
/** +5 EXP pour une partie terminée (1 par minute maximum côté serveur). Renvoie l'EXP gagnée. */
export async function finishGame(): Promise<number> {
  if (!state.profile) return 0;
  const before = state.profile.exp;
  try { await getSupabase().rpc('finish_game'); await loadProfile(); } catch { return 0; }
  return (state.profile?.exp ?? before) - before;
}

const CRAFT_MSG: Record<string, string> = { poor: 'Il te manque de l’Enkephalin (20 par module).', bad: 'Quantité invalide.', auth: 'Connecte-toi d’abord.' };
/** Convertit 20 × n Enkephalin en n modules, entièrement côté serveur. Renvoie `null` si ça a marché, sinon le message d'erreur. */
export async function craftModules(n = 1): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('craft_module', { p_count: n });
  await loadProfile();
  if (error) return error.message;
  return data === 'ok' ? null : CRAFT_MSG[String(data)] ?? 'Erreur inattendue, réessaie.';
}

export interface ShopItem { id: string; kind: 'pfp' | 'skin' | 'deco'; name: string; price: number; char_id: string | null; file: string | null; active: boolean; rarity: number; gacha: boolean }
let catalog: ShopItem[] = [];
export async function loadCatalog(): Promise<ShopItem[]> {
  const { data } = await getSupabase().from('shop_items').select('id,kind,name,price,char_id,file,active,rarity,gacha').eq('active', true);
  catalog = (data ?? []) as ShopItem[]; subs.forEach((f) => f());
  return catalog;
}
/** Catalogue des cosmétiques (chargé une fois la connexion faite). */
export function useCatalog(): ShopItem[] {
  const { status } = useAccount();
  useEffect(() => { if (status === 'in' && !catalog.length) void loadCatalog().catch(() => undefined); }, [status]);
  // Les skins sans visuel (anciens « placeholder ») sont masqués : les lignes restent en base, rien n'est supprimé.
  return useMemo(() => catalog.filter((i) => i.kind !== 'skin' || !!SKIN_ITEMS[i.id]), [catalog]);
}
export async function loadInventory(): Promise<string[]> {
  if (!state.profile) return [];
  const { data } = await getSupabase().from('inventory').select('item_id');
  return (data ?? []).map((r) => r.item_id as string);
}
const BUY_MSG: Record<string, string> = { ok: 'Acheté !', owned: 'Déjà possédé.', poor: 'Pas assez de Modules.', unknown: 'Objet introuvable.', auth: 'Connecte-toi d’abord.' };
export async function buyItem(id: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('buy_item', { p_id: id });
  await loadProfile();
  return error ? error.message : BUY_MSG[String(data)] ?? String(data);
}
export async function equipSkin(charId: string, itemId: string | null): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('equip_skin', { p_char: charId, p_item: itemId });
  if (error) return error.message;
  await loadProfile();
  return data === 'ok' ? null : 'Skin non possédé.';
}


// ---------------- Upload de pfp (tout joueur connecté) ----------------
const PFP_MSG: Record<string, string> = { ok: 'Ajoutée à la Dispense !', auth: 'Connecte-toi d’abord.', name: 'Nom invalide (1 à 30 caractères).', path: 'Fichier refusé.', missing: 'Envoi incomplet, réessaie.', dup: 'Cette image existe déjà.', limit: 'Limite atteinte : 3 images par jour.' };
/** Recadre au centre en carré, réduit à 256 px et convertit en webp (navigateur). */
export async function imageToWebp(file: File, size = 256): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); if (!g) throw new Error('canvas');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  for (const q of [0.88, 0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/webp', q));
    if (blob && blob.type === 'image/webp' && blob.size <= 150 * 1024) return blob;
  }
  throw new Error('Image trop lourde même compressée.');
}
export const pfpUrl = (file: string): string => `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ''}/storage/v1/object/public/pfp/${file.replace(/^u\//, '')}`;
/** Convertit en webp, envoie dans le dossier du joueur puis ajoute l'image à la Dispense. Renvoie le message à afficher. */
export async function uploadPfp(file: File, name: string): Promise<string> {
  const uid = state.profile?.id;
  if (!uid) return PFP_MSG.auth;
  if (!file.type.startsWith('image/')) return 'Ce fichier n’est pas une image.';
  if (file.size > 15 * 1024 * 1024) return 'Image trop grande (15 Mo max).';
  try {
    const blob = await imageToWebp(file);
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16);
    const path = `${uid}/${rnd}.webp`;
    const sb = getSupabase();
    const up = await sb.storage.from('pfp').upload(path, blob, { contentType: 'image/webp', upsert: false });
    if (up.error) return up.error.message;
    const { data, error } = await sb.rpc('submit_pfp', { p_name: name, p_path: path });
    if (error) return error.message;
    if (data === 'ok') await loadCatalog();
    return PFP_MSG[String(data)] ?? String(data);
  } catch (e) { return e instanceof Error ? e.message : 'Échec de l’envoi.'; }
}

export interface Mail { id: string; title: string; body: string; enk: number; item_id: string | null; created_at: string; expires_at: string | null; read: boolean; claimed: boolean }
export async function loadMails(): Promise<Mail[]> {
  if (!state.profile) return [];
  const sb = getSupabase();
  const [{ data: ms }, { data: st }] = await Promise.all([
    sb.from('mails').select('id,title,body,enk,item_id,created_at,expires_at').order('created_at', { ascending: false }).limit(100),
    sb.from('mail_state').select('mail_id,read_at,claimed_at'),
  ]);
  const by = new Map((st ?? []).map((s) => [s.mail_id as string, s]));
  const now = Date.now();
  return (ms ?? []).filter((m) => !m.expires_at || new Date(m.expires_at as string).getTime() > now)
    .map((m) => ({ ...(m as Omit<Mail, 'read' | 'claimed'>), read: !!by.get(m.id as string)?.read_at, claimed: !!by.get(m.id as string)?.claimed_at }));
}
export async function readMail(id: string): Promise<void> { try { await getSupabase().rpc('read_mail', { p_id: id }); } catch { /* ignore */ } }
export async function claimMail(id: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('claim_mail', { p_id: id });
  await loadProfile();
  return error ? error.message : data === 'ok' ? 'Récompense récupérée !' : data === 'claimed' ? 'Déjà récupérée.' : 'Courrier introuvable.';
}

export interface Friends { friends: Profile[]; incoming: Profile[]; outgoing: Profile[] }
export async function loadFriends(): Promise<Friends> {
  const me = state.profile?.id;
  const out: Friends = { friends: [], incoming: [], outgoing: [] };
  if (!me) return out;
  const sb = getSupabase();
  const { data: rows } = await sb.from('friendships').select('requester,addressee,status');
  if (!rows?.length) return out;
  const ids = [...new Set(rows.flatMap((r) => [r.requester as string, r.addressee as string]))].filter((i) => i !== me);
  const { data: ps } = await sb.from('profiles').select(COLS).in('id', ids);
  const byId = new Map((ps ?? []).map((p) => [p.id as string, p as Profile]));
  for (const r of rows) {
    const other = byId.get((r.requester === me ? r.addressee : r.requester) as string);
    if (!other) continue;
    if (r.status === 'accepted') out.friends.push(other);
    else if (r.requester === me) out.outgoing.push(other);
    else out.incoming.push(other);
  }
  return out;
}
const SEND_MSG: Record<string, string> = {
  sent: 'Demande envoyée.', accepted: 'Vous êtes maintenant amis !', already: 'Vous êtes déjà amis.', pending: 'Demande déjà envoyée.',
  unknown: 'Aucun joueur avec ce pseudo.', self: 'Tu ne peux pas t’ajouter toi-même.', auth: 'Connecte-toi d’abord.',
};
export async function sendRequest(username: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('send_friend_request', { p_username: username.trim() });
  return error ? error.message : SEND_MSG[String(data)] ?? String(data);
}
export async function acceptRequest(fromId: string): Promise<void> {
  if (state.profile) await getSupabase().from('friendships').update({ status: 'accepted' }).eq('requester', fromId).eq('addressee', state.profile.id);
}
export async function removeFriend(otherId: string): Promise<void> {
  const me = state.profile?.id; if (!me) return;
  await getSupabase().from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${otherId}),and(requester.eq.${otherId},addressee.eq.${me})`);
}

export async function equipDeco(itemId: string | null): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('equip_deco', { p_item: itemId });
  if (error) return error.message;
  await loadProfile();
  return data === 'ok' ? null : 'Décoration non possédée.';
}

export interface Drop { id: string; dup: boolean }
export interface ExtractResult { items: Drop[]; refund: number }
const EXTRACT_MSG: Record<string, string> = { poor: 'Pas assez de ressources.', auth: 'Connecte-toi d’abord.', bad: 'Demande invalide.', empty: 'Cette bannière est vide pour l’instant.' };
/** Extraction (gacha) : tout est tiré et débité côté serveur. n = 1 (2 Enkephalin) ou 10 (1 Module). */
export async function extractItems(n: 1 | 10, kind: 'pfp' | 'deco' | 'skin'): Promise<ExtractResult | string> {
  const { data, error } = await getSupabase().rpc('extract_items', { p_n: n, p_kind: kind });
  await loadProfile();
  if (error) return error.message;
  const d = data as { status?: string; items?: Drop[]; refund?: number } | null;
  if (d?.status === 'ok' && Array.isArray(d.items)) return { items: d.items, refund: d.refund ?? 0 };
  return EXTRACT_MSG[String(d?.status)] ?? 'Erreur inattendue, réessaie.';
}

/** Skins équipés par le joueur local : persoId → clé de skin animé (cosmétique). */
export function localSkinMap(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [c, item] of Object.entries(state.profile?.skins ?? {})) { const k = SKIN_ITEMS[item]; if (k && SKINS[k]?.char === c) out[c] = k; }
  return out;
}
