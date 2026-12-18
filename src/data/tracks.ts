/** Musiques disponibles pour la Radio. Pour en ajouter : déposer le mp3 dans public/sounds/ puis l'ajouter ici (et relancer le build). */
export interface Track { id: string; name: string; file: string; /** Réglage de volume propre à la piste (1 = normal). */ gain?: number }
export const TRACKS: Track[] = [
  { id: 'menu', name: 'Thème du menu', file: 'sounds/menu.mp3' },
  { id: 'battle', name: 'Lei Heng theme', file: 'sounds/battle.mp3' },
  { id: 'neutral', name: 'Lobotomy Corporation – Neutral 01', file: 'sounds/ost/neutral.mp3', gain: 0.5 },
  { id: 'giratina', name: 'Pokémon Platinum – Battle Giratina (Symphonic Metal Cover)', file: 'sounds/ost/giratina.mp3' },
  { id: 'execution', name: 'Execution Clap – Kasane Teto', file: 'sounds/ost/execution.mp3' },
  { id: 'irisout', name: 'Kenshi Yonezu – IRIS OUT', file: 'sounds/ost/irisout.mp3' },
  { id: 'poems', name: 'Poems of a Machine', file: 'sounds/ost/poems.mp3' },
  { id: 'ricardo', name: 'Ricardo Rap Song – Hit the Jackpot', file: 'sounds/ost/ricardo.mp3' },
  { id: 'birdbrain', name: 'BIRDBRAIN – OK Glass feat. Kasane Teto', file: 'sounds/ost/birdbrain.mp3' },
  { id: 'hero', name: 'Mili – Hero', file: 'sounds/ost/hero.mp3' },
  { id: 'andthen', name: 'And Then is Heard No More', file: 'sounds/ost/andthen.mp3' },
  { id: 'rendezvous', name: 'Mili – Rendezvous', file: 'sounds/ost/rendezvous.mp3' },
  { id: 'saikai', name: 'Mili – SAIKAI', file: 'sounds/ost/saikai.mp3' },
];
export const NO_TRACK = 'off';
/** Choix « Aléatoire » : une piste du pool de combat est tirée au début de chaque combat. */
export const RANDOM_TRACK = 'random';
export const BATTLE_POOL = TRACKS.filter((t) => t.id !== 'menu' && t.id !== 'neutral').map((t) => t.id);
/** Pool du tirage aléatoire selon le contexte : combat = pistes de combat, ailleurs = toutes. */
export const poolFor = (cat: string): string[] => (cat === 'battle' ? BATTLE_POOL : TRACKS.map((t) => t.id));

/** Les trois moments où la musique change. */
export type Category = 'menu' | 'bans' | 'battle';
export const CATEGORIES: { id: Category; label: string; desc: string }[] = [
  { id: 'menu', label: 'Menu', desc: 'Écran d’accueil et sections hors partie' },
  { id: 'bans', label: 'Bans', desc: 'Sélection et bans des personnages' },
  { id: 'battle', label: 'Combat', desc: 'Pendant les combats' },
];
export const DEFAULT_RADIO: Record<Category, string> = { menu: 'menu', bans: 'neutral', battle: RANDOM_TRACK };
