/** Musiques disponibles pour la Radio. Pour en ajouter : déposer le mp3 dans public/sounds/ puis l'ajouter ici (et relancer le build). */
export interface Track { id: string; name: string; file: string }
export const TRACKS: Track[] = [
  { id: 'menu', name: 'Thème du menu', file: 'sounds/menu.mp3' },
  { id: 'battle', name: 'Thème de combat', file: 'sounds/battle.mp3' },
];
export const NO_TRACK = 'off';

/** Les trois moments où la musique change. */
export type Category = 'menu' | 'bans' | 'battle';
export const CATEGORIES: { id: Category; label: string; desc: string }[] = [
  { id: 'menu', label: 'Menu', desc: 'Écran d’accueil et sections hors partie' },
  { id: 'bans', label: 'Bans', desc: 'Sélection et bans des personnages' },
  { id: 'battle', label: 'Combat', desc: 'Pendant les combats' },
];
export const DEFAULT_RADIO: Record<Category, string> = { menu: 'menu', bans: 'menu', battle: 'battle' };
