# Limbus Arena — PvP Draft Arena

Jeu web multijoueur inspiré de Limbus Company : draft (3 picks, D20, bans), combat 2v2 à coins / clashes / Sanity / statuts, 12 personnages.
React + TypeScript + Vite, multijoueur via Supabase Realtime, hébergé sur GitHub Pages.

## Lancer
```
npm install
npm run dev          # http://localhost:5173
npm test             # tests (moteur, personnages, draft, synchronisation)
npm run simulate     # matrice de duels entre les 12 personnages
npm run tune         # auto-équilibrage (ajuste src/data/balance.ts)
npm run build
```
Le mode **Entraînement** (vs IA) fonctionne sans aucune configuration.

## Multijoueur
Voir [docs/SUPABASE.md](docs/SUPABASE.md). Un joueur crée un salon (code à 6 caractères + lien `#room=CODE`), l'autre rejoint.

## Déploiement GitHub Pages
1. Pousse le dépôt sur GitHub (branche `main`).
2. `Settings → Pages → Source : GitHub Actions`.
3. `Settings → Secrets and variables → Actions → Variables` : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (clé anon uniquement).
4. Le workflow `.github/workflows/deploy.yml` teste, construit et publie à chaque push.

## Architecture
- `src/engine` : moteur déterministe (coins, clash, sanity, statuts, vitesse, résonance), `registry`, `statusDefs`.
- `src/data/characters/*.ts` : un fichier par personnage ; `src/data/balance.ts` : équilibrage centralisé.
- `src/draft` : draft + ban ; `src/ai` : IA / bot ; `src/net` : protocole, transport Supabase/loopback ; `src/ui` : interface.
- Ajouter un personnage : créer un fichier dans `src/data/characters`, l'ajouter dans `src/data/index.ts`.

## Règles de combat notables
- **Deck de compétences** : chaque unité a un deck de 8 cartes (4 S1, 2 S2, 2 S3) mélangé, une carte est tirée par tour ; seules les compétences de ce tier (plus les actions spéciales `ex` / `def`) sont jouables. Réglable dans `CONFIG.SKILL_DECK`.
- **Sanity** : on la perd en perdant un clash (et en Stagger / mort d'allié), plus en encaissant des coups (`SP_EVENTS.hitTakenPerHit = 0`).
- Les sacrifices de PV de Surtr ne peuvent pas la faire entrer en Stagger.

## Adaptations PvP (documentées dans chaque fiche personnage, onglet « Notes d'adaptation »)
Les 5 identités Limbus reprennent leurs kits Prydwen ; seules les valeurs numériques sont ajustées (BALANCE) et certaines mécaniques
d'équipe (ex. Outis, Furioso-Replica de Yi Sang) sont adaptées à un 2v2. Paramètres globaux dans `src/engine/config.ts`.
