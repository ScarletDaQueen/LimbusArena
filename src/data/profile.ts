/** Données de personnalisation du profil. À compléter avec les images et phrases fournies par le créateur. */

/** Phrases à trou façon Limbus : `{}` est remplacé par le mot choisi par le joueur (20 caractères max). */
export const PHRASES: { id: string; text: string }[] = [
  { id: 'p1', text: 'Mon arme préférée : {}.' },
  { id: 'p2', text: 'Je ne perds jamais contre {}.' },
  { id: 'p3', text: 'Un jour, je battrai {}.' },
  { id: 'p4', text: 'Le {} est la clé de la victoire.' },
  { id: 'p5', text: 'Prépare-toi, {} arrive !' },
  { id: 'p6', text: 'Tout est une question de {}.' },
];
export const MAX_WORD = 20;

/** Images de profil personnalisées (fichiers dans public/avatars/), en plus des portraits de personnages. */
export const CUSTOM_AVATARS: { id: string; file: string; name: string }[] = [];

export const MAX_FAVORITES = 3;
export const USERNAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
