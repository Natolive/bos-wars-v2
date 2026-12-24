# Bos Wars, version web

Remake de [Bos Wars](https://www.boswars.org/) jouable dans le navigateur, en solo avec un à sept bots, chacun pour soi ou en équipes, ou en ligne de deux à huit joueurs, les bots tenant les places vides.
PixiJS (WebGL), TypeScript, Vite.

```sh
nvm use          # Node 22
npm install
npm run dev      # jouer en local, multijoueur compris
npm test         # règles, cartes, et parties complètes IA contre IA
npm run build    # version statique dans dist/
```

## Organisation

| Dossier | Rôle | Dépend de |
|---|---|---|
| `src/data/` | Unités, bâtiments et cartes (`catalog.ts` les réunit) ; `classic-maps.json` est produit par `npm run maps -- <sources 2.8>`, avec les titres et présentations de `tools/convert-maps.mjs` | rien |
| `src/sim/` | Règles du jeu à 30 cycles/s, sans DOM. `world.ts` porte l'état, `sim.ts` enchaîne les systèmes (économie, comportement, combat, déplacement, vision) | `data` |
| `src/ai/` | Adversaire : économie, chantiers et production (`ai.ts`), 3 niveaux (`levels.ts`), placement, lecture de l'ennemi et choix des unités (`scout.ts`), choix du rival, éclaireurs, défense, assauts et raids (`army.ts`). `matchups.ts` est produit par `node tools/matchups.ts` | `sim`, `data` |
| `src/net/` | Protocole en ligne et liaison avec le serveur | rien |
| `server/` | Salons de deux à huit joueurs (`rooms.ts`), et serveur de production (`index.ts`) | `src/net` |
| `src/art/` | Tous les graphismes, dessinés en code ; `worksite.ts` pour les grues, charpentes et bras | `data` |
| `src/render/` | Affichage PixiJS : caméra, entités, chantiers, ateliers et tourelles animés, particules, brouillard, itinéraires | `art`, `sim` |
| `src/audio/` | Sons ; les fichiers et `data/sounds.json` sont produits par `npm run sounds -- <sources 2.8>` (demande ffmpeg) | `data` |
| `src/game/` | Partie en cours : état du joueur, sélection, ordres, boucle | tout ce qui précède, messages de `ui` |
| `src/input/` | Souris, clavier, défilement | `game`, `ui` |
| `src/ui/` | HUD, commandes, mini-carte, menu, dialogues | `game` |

Pour ajouter une unité : ses valeurs dans `data/units.ts`, son dessin dans `art/units.ts`, et son nom dans `trains` du bâtiment qui la produit.

## Équipes

`new Sim(carte, graine, équipes)` : une équipe par joueur, -1 pour une base vide, et chacun pour soi par défaut. Une équipe partage sa vue et ne se tire pas dessus (`allied` dans `world.ts`).
Un joueur sans bâtiment ni ingénieur est éliminé ; `winner` est le numéro de l'équipe gagnante.

## Multijoueur

Seules les commandes circulent (`src/sim/commands.ts`) : le serveur les regroupe en tours et chaque navigateur calcule la même partie, bots compris (`src/game/turns.ts`).
La simulation doit donc rester déterministe : ni `Math.random`, ni `Math.sin` ou `Math.hypot` dans `src/sim/`, `src/ai/` et `src/data/`, mais `sim.rand()` et `src/util/math.ts`.
Une empreinte de l'état est comparée toutes les dix secondes de jeu. Une coupure de moins de 30 s met la partie en attente ; au-delà, ou après un départ, un bot reprend la base (en duel, l'autre gagne par forfait).
Mettre en ligne une nouvelle version coupe les parties en cours.

## Mise en ligne

Chaque push sur `main` compile, teste, puis déploie sur https://boswars.natolive.fr (`.github/workflows/ci.yml`).
La CI envoie l'image par SSH à `/srv/boswars/deploy.sh` (copie dans `deploy/`) ; le Caddy du serveur ajoute le HTTPS.
Revenir à l'une des trois dernières versions, sur le serveur : `/srv/boswars/deploy.sh <sha>`.

## Versions

Les versions sont les [releases GitHub](https://github.com/Natolive/bos-wars-v2/releases), et le jeu les affiche sur l'écran d'accueil (seules les lignes en `- ` sont reprises).
Pour en publier une : `npm version <x.y.z> --no-git-tag-version`, commit et push, puis, une fois le site à jour, `gh release create v<x.y.z> --notes "- …"`.

Chaque release publie aussi une image Docker sur GitHub Packages. Pour héberger le jeu soi-même, multijoueur compris, sur http://localhost:3000 :

```sh
docker run --rm -p 3000:3000 ghcr.io/natolive/bos-wars-v2:latest
```

## Écarts avec l'original

- Vitesse réglable de ×1 (cadence d’origine) à ×3, ×2 par défaut.
- Déplacement fluide au lieu de case par case, et pas de tir ami.
- On perd quand il ne reste ni bâtiment ni ingénieur (et non la dernière unité).
- Minimum de 2000 énergie et 1000 magma au départ, car certaines cartes commencent à zéro.
- L'IA ne suit plus les scripts d'origine : elle adapte son économie, ses unités et ses attaques. Elle ne triche pas sur les ressources, mais connaît les points chauds et les bâtiments adverses.
- Absents pour l'instant : marine, silo nucléaire, transport de troupes, campagnes, sauvegarde.

## Licence

GPL v2 ou ultérieure, comme Bos Wars, © 2004-2023 Tina Petersen Jensen, François Beerten et al.
Règles, cartes classiques et bruitages en sont dérivés ; le reste est modifié ou réécrit depuis le 22 décembre 2026.
Licences des composants distribués avec le jeu : [`public/credits.txt`](public/credits.txt).
