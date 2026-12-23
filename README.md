# Bos Wars, version web

Remake de [Bos Wars](https://www.boswars.org/) jouable dans le navigateur, en solo contre l'IA ou à deux en ligne.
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
| `src/data/` | Unités, bâtiments et cartes ; `classic-maps.json` est produit par `npm run maps -- <sources 2.8>` | rien |
| `src/sim/` | Règles du jeu à 30 cycles/s, sans DOM. `world.ts` porte l'état, `sim.ts` enchaîne les systèmes (économie, comportement, combat, déplacement, vision) | `data` |
| `src/ai/` | Adversaire : économie, chantiers et production (`ai.ts`), 3 niveaux (`levels.ts`), placement, lecture de l'ennemi et choix des unités (`scout.ts`), éclaireurs, défense, assauts et raids (`army.ts`). `matchups.ts` est produit par `node tools/matchups.ts` | `sim`, `data` |
| `src/net/` | Protocole en ligne et liaison avec le serveur | rien |
| `server/` | Salons à deux joueurs (`rooms.ts`), et serveur de production (`index.ts`) | `src/net` |
| `src/art/` | Tous les graphismes, dessinés en code ; `worksite.ts` pour les grues, charpentes et bras | `data` |
| `src/render/` | Affichage PixiJS : caméra, entités, chantiers, ateliers et tourelles animés, particules, brouillard, itinéraires | `art`, `sim` |
| `src/audio/` | Sons | rien |
| `src/game/` | Partie en cours : état du joueur, sélection, ordres, boucle | tout ce qui précède, messages de `ui` |
| `src/input/` | Souris, clavier, défilement | `game`, `ui` |
| `src/ui/` | HUD, commandes, mini-carte, menu, dialogues | `game` |

Pour ajouter une unité : ses valeurs dans `data/units.ts`, son dessin dans `art/units.ts`, et son nom dans `trains` du bâtiment qui la produit.

## Multijoueur

Seules les commandes circulent (`src/sim/commands.ts`) : le serveur les regroupe en tours et chaque navigateur calcule la même partie.
La simulation doit donc rester déterministe : ni `Math.random`, ni `Math.sin` ou `Math.hypot` dans `src/sim/` et `src/data/`, mais `sim.rand()` et `src/util/math.ts`.
Une empreinte de l'état est comparée toutes les dix secondes de jeu. Une coupure de moins de 30 s met la partie en attente.
Mettre en ligne une nouvelle version coupe les parties en cours.

## Mise en ligne

Chaque push sur `main` compile, teste, puis déploie sur https://boswars.natolive.fr (`.github/workflows/ci.yml`).
La CI envoie l'image par SSH à `/srv/boswars/deploy.sh` (copie dans `deploy/`) ; le Caddy du serveur ajoute le HTTPS.
Revenir à l'une des trois dernières versions, sur le serveur : `/srv/boswars/deploy.sh <sha>`.

## Écarts avec l'original

- Vitesse réglable de ×1 (cadence d’origine) à ×3, ×2 par défaut.
- Déplacement fluide au lieu de case par case, et pas de tir ami.
- On perd quand il ne reste ni bâtiment ni ingénieur (et non la dernière unité).
- Minimum de 2000 énergie et 1000 magma au départ, car certaines cartes commencent à zéro.
- L'IA ne suit plus les scripts d'origine : elle adapte son économie, ses unités et ses attaques. Elle ne triche pas sur les ressources, mais connaît les points chauds et les bâtiments adverses.
- Absents pour l'instant : marine, silo nucléaire, transport de troupes, campagnes, sauvegarde.

## Licence

GPL v2 ou ultérieure, comme Bos Wars, © 2004-2023 Tina Petersen Jensen, François Beerten et al.
Règles, IA, cartes classiques et bruitages en sont dérivés.
