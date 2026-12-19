# Configuration de Supabase (multijoueur en ligne)

Le jeu n'utilise **que Supabase Realtime (Broadcast + Presence)**. Aucune table, aucune base de données, aucun code serveur.

## 1. Créer le projet
1. Crée un compte sur https://supabase.com et un nouveau projet (offre gratuite suffisante).
2. `Project Settings → API` : copie **Project URL** et la clé **anon / public**.
3. **N'utilise JAMAIS la clé `service_role`** dans ce projet : elle donne tous les droits et ne doit jamais être publiée.

## 2. Configurer le projet
- En local : copie `.env.example` en `.env.local` et remplis `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis `npm run dev`.
- Sur GitHub : `Settings → Secrets and variables → Actions → Variables` : crée `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
  (ces valeurs finissent de toute façon dans le JavaScript public : c'est normal pour une clé anon).
- Realtime est activé par défaut. Pas de SQL à exécuter.

## 3. Modèle de sécurité
Le serveur ne reçoit ni ne stocke d'état de jeu : il ne fait que relayer des messages entre deux clients.
- **Graine aléatoire commune** : engagement/révélation (commit-reveal) des deux joueurs, aucun ne peut la choisir seul.
- **Actions de combat** : chaque joueur publie d'abord le hash SHA-256 de ses actions (+ nonce) et le hash de l'état du combat, puis les révèle seulement quand l'adversaire s'est engagé. Impossible d'adapter son choix à celui de l'autre.
- **Validation** : chaque client rejoue le moteur déterministe et revalide chaque message de l'adversaire (picks, bans, actions). Un message invalide, un hash qui ne correspond pas ou un état divergent interrompt la partie (« Partie interrompue »).
- **Reconnexion** : messages numérotés, resynchronisation automatique, journal sauvegardé en localStorage (recharger la page reprend la partie, bouton « Reprendre »).
- Le salon est limité à 2 clients (Presence). Le code est généré aléatoirement (6 caractères, ~10⁹ combinaisons).

## 4. Durcissement optionnel
`Realtime → Settings` : désactive « Allow public access » et utilise des canaux privés avec des politiques RLS sur `realtime.messages`
(nécessite alors Supabase Auth anonyme). Non requis pour jouer.

## Comptes, profils et amis

Migration appliquée : tables `profiles` et `friendships` (RLS activée), fonctions `username_available`, `record_game` et `send_friend_request`.
Les comptes utilisent Supabase Auth avec un e-mail interne dérivé du pseudo (`scarletdaqueen2+pseudo@gmail.com`, boîte du créateur) : **désactive « Confirm email »** dans *Authentication → Providers → Email*, sinon l'inscription ne renvoie pas de session.
Seule la clé publique est utilisée côté client ; les stats ne peuvent être modifiées que via `record_game` (limité à 1 appel / 15 s).

## Niveaux, Enkephalin, inventaire, courrier

Migration `levels_enkephalin_inventory_mail` (colonnes `exp`, `enk`, `enk_at`, `radio`, `skins` sur `profiles` ; tables `shop_items`, `inventory`, `mails`, `mail_state`).

- Enkephalin : +1 toutes les 5 minutes, calculé à la demande par `sync_enk()` (hors ligne compris).
- EXP : `finish_game()` donne +5 EXP par partie terminée (1 par minute max). La courbe de niveaux est dans `src/data/levels.ts`.
- Ajouter un objet : `insert into shop_items (id, kind, name, price, char_id, file)` (kind `pfp` ou `skin` ; le fichier d'un pfp va dans `public/avatars/`).
- Envoyer un courrier : `insert into mails (to_user, title, body, enk, item_id)` (`to_user` null = tous les joueurs).

### Enkephalin : plafond et modules (migration `enkephalin_cap_and_modules`)
Plafond 130 + 1 par niveau (`enk_max`), régénération arrêtée à la jauge pleine, `craft_module(n)` : 20 Enkephalin = 1 module (transaction verrouillée, anti double-clic). Courrier/boutique peuvent dépasser le plafond.

## Extraction (gacha)
Migration `extraction_gacha` : colonnes `shop_items.rarity` (1–3) et `shop_items.gacha`, `profiles.deco` ; types d'objet `pfp`, `skin`, `deco` ; fonctions `extract_items(n)` (n = 1 : 2 Enkephalin, n = 10 : 1 Module ; tirage et paiement côté serveur, au moins la rareté II garantie sur ×10 (icônes I, II, III à la place des étoiles), doublon = +1 Enkephalin) et `equip_deco`.
- Taux : ★★★ 5 %, ★★ 25 %, ★ 70 %.
- Ajouter un objet tirable : `insert into shop_items (id, kind, name, price, char_id, file, rarity, gacha) values (...)` avec `gacha = true` (image dans `public/avatars/` pour un pfp, `public/decos/` pour une bannière ; un skin sans fichier = placeholder).
- Les anciens portraits `img:` déjà équipés restent affichés ; on ne peut plus en choisir de nouveaux (ils sont tirables sous forme d'objets `pfp_*`).

## Skins animés (déc. 2026)
Migration additive `add_animated_skins` : 6 lignes dans `shop_items` (kind `skin`, gacha=true) :
`skin_thumb`→rodion, `skin_ring`→honglu, `skin_middle`→outis, `skin_index2`→yisang, `skin_pinky`→ryoshu, `skin_vergilius`→surtr.
Aucune donnée existante modifiée. Les animations sont dans `public/skins/` (définies dans `src/data/skins.ts`).

## Skins Miku (déc. 2026)
Ajout additif dans `shop_items` : `skin_miku_cooking`, `skin_miku_crazy`, `skin_miku_white` (rareté 1) et `skin_miku_bunny` (rareté 2), `gacha=true`. Rien d'existant modifié.

Skin Teto : `skin_teto_synth` (Synth V Teto, rareté 2, gacha) — ajout additif.
Skin Teto : `skin_teto_plush` (Teto Plush, rareté 1, gacha) — ajout additif.
