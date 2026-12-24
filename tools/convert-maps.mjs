// Convertit des cartes Bos Wars 2.8 en src/data/classic-maps.json.
// Usage : npm run maps -- /chemin/vers/boswars-2.8-src
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2]
if (!root) throw new Error('Usage: npm run maps -- <boswars-2.8-src>')
// [titre, ambiance (voir biomes.ts), présentation, joueurs d'origine gardés (tous par défaut)]
const MAPS = {
  '4on4': ['Quatre contre quatre', 'delta', 'Immense : quatre bases aux quatre coins, un lac au centre.'],
  antarticum: ['Antarctique', 'boreal', 'Quatre bases serrées sur la glace, le combat est immédiat.'],
  'atoll-walk': ['L’atoll', 'delta', 'Une poignée d’ingénieurs face à une armée installée. Pour joueurs aguerris.'],
  battlefield: ['Champ de bataille', 'battlefield', 'Des cratères de bombes et des bases déjà lancées.'],
  bottleneck: ['Le goulot', 'delta', 'Des bras de mer et des passages étroits entre deux bases.'],
  boxland: ['Les boîtes', 'caldera', 'Quatre camps cloisonnés, presque sans réserves au départ.'],
  bridge: ['Le pont', 'river', 'Votre armée doit franchir un pont tenu par des dizaines de tourelles.'],
  bridge2far: ['Un pont trop loin', 'pont', 'Un long duel en travers de la carte.'],
  cannons: ['Les canons', 'caldera', 'Minuscule, sans ingénieur : canons et tourelles se font déjà face.'],
  canyon: ['Canyon', 'canyon', 'Deux bases de part et d’autre d’un canyon riche en magma.'],
  chilka: ['Lac Chilka', 'river', 'Un labyrinthe d’îlots et de bras d’eau, très boisé.'],
  clover: ['Le trèfle', 'river', 'Quatre feuilles, quatre bases, chacune gardée par deux grosses tourelles.'],
  cornered: ['Dans les coins', 'delta', 'Les coins regorgent de richesses, et attirent du monde. Forces inégales.'],
  'empty-buildings': ['Bâtiments vides', 'caldera', 'Huit bases complètes, mais personne dedans : formez vite des troupes.'],
  'go-and-multiply': ['Croissez et multipliez', 'canyon', 'Quatre bases collées au centre et de la place tout autour : étendez-vous vite.'],
  'go-east': ['Vers l’est', 'mesa', 'Un très long couloir, quatre bases en file. Celles du milieu sont prises entre deux feux.'],
  guerillawarfare: ['Guérilla', 'river', 'Quelques tourelles dans la jungle face à un camp retranché.'],
  hospitality: ['Hospitalité', 'river', 'Une forêt épaisse et pas de coffre-fort : tout est à bâtir.'],
  islandwar: ['La guerre de l’île', 'delta', 'Une seule île pour deux bases.'],
  'lava-river': ['Rivière de lave', 'volcanic-grounds', 'Une coulée de points chauds faibles entre deux bases toutes proches.'],
  'multiple-fronts-total-war': ['Guerre totale', 'mesa', 'Plusieurs fronts à tenir en même temps.'],
  'overpopulation-narrow-paths': ['Sentiers étroits', 'caldera', 'Deux forteresses et des chemins trop étroits pour leurs armées.'],
  ringway: ['Le périphérique', 'canyon', 'Trois bases le long d’une route circulaire.'],
  river: ['La rivière', 'river', 'Une rivière sépare deux bases déjà équipées.'],
  'run-for-your-life': ['Sauve qui peut', 'river', 'Les canons ennemis sont en place dès le départ.'],
  smallland: ['Petit pays', 'river', 'Deux bases voisines sur un petit terrain, un seul ingénieur chacun.'],
  swampdwellers: ['Les gens du marais', 'river', 'Trois bases dans un vaste marais.', [0, 1, 2]], // sans les villages à navires
  'the-river': ['Le fleuve', 'river', 'Quelque chose rôde de l’autre côté du fleuve.'],
  'the-small-ring': ['Le petit anneau', 'canyon', 'Un anneau de terre autour d’un lac, semé de points chauds.'],
  tokelau: ['Tokelau', 'delta', 'Trois ingénieurs, un atoll et rien d’autre.'],
  trenches: ['Les tranchées', 'battlefield', 'Tenez vos lignes face à des centaines de soldats.'],
  'volcanic-grounds': ['Terres volcaniques', 'volcanic-grounds', 'De la lave partout entre les deux bases.'],
  wetlands01: ['Zones humides', 'delta', 'Quatre bases dispersées dans les marais.'],
  wetlands02: ['Marais fortifié', 'delta', 'Votre voisin est déjà solidement installé.'],
  wormroads: ['Les galeries', 'mesa', 'Trois adversaires bien équipés au bout de routes sinueuses.'],
  zombies: ['Zombies', 'caldera', 'Quatre forteresses autour de la vôtre.'],
}
// Absentes : patches (planche d'essai) et overpopulation-destroyers, -getoverit, -safe-distance, -stampede,
// dont les adversaires n'ont ni base ni ingénieur et seraient donc éliminés d'office.
const NEUTRAL = /^(tree|(weak)?hotspot$|rock)/, PLANT = /^(morel|antharus|pitcher|rafflesia)/ // les plantes donnent la même énergie qu'un arbre

const types = {}
const loadTypes = file => {
  const re = /patchType\("([^"]+)",[^,]+,\s*(\d+),\s*(\d+),\s*\{([^}]*)\}/g
  for (const m of readFileSync(file, 'utf8').matchAll(re))
    types[m[1]] = { w: +m[2], h: +m[3], f: m[4].match(/0x[0-9a-f]+|\d+/gi).map(Number) }
}
for (const f of readdirSync(join(root, 'patches'))) if (f.endsWith('.lua')) loadTypes(join(root, 'patches', f))

const maps = {}
for (const [id, [title, biome, blurb, kept]] of Object.entries(MAPS)) {
  const dir = join(root, 'maps', id + '.map')
  if (existsSync(join(dir, 'patch.lua'))) loadTypes(join(dir, 'patch.lua'))
  const text = readdirSync(dir).filter(f => /\.(lua|sms|smp)$/.test(f)).map(f => readFileSync(join(dir, f), 'utf8')).join('\n')
  const [, humans, w, h] = text.match(/PresentMap\([^\n]*?",\s*(\d+),\s*(\d+),\s*(\d+)/).map(Number)
  // g = sol, r = sol non constructible, x = infranchissable, w = eau
  const tiles = Array(w * h).fill('x')
  const patches = [...text.matchAll(/^\s*patch\("([^"]+)",\s*(-?\d+),\s*(-?\d+)/gm)]
  // boucle Lua « patch(nom, i*16, j*16) » : le motif pave toute la carte
  for (const m of text.matchAll(/patch\("([^"]+)", i\*(\d+), j\*(\d+)\)/g))
    for (let y = 0; y < h; y += +m[3]) for (let x = 0; x < w; x += +m[2]) patches.push([0, m[1], x, y])
  for (const m of patches) {
    const t = types[m[1]]
    if (!t) { console.warn(id, 'patch inconnu', m[1]); continue }
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) {
      const x = +m[2] + i, y = +m[3] + j, f = t.f[j * t.w + i]
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      if (f & 0x200) continue // transparent : garde le patch du dessous
      tiles[y * w + x] = f & 0x100 ? 'x' : f & 0x10 ? (f & 0x80 ? 'r' : 'g') : f & 0x48 ? 'w' : 'x'
    }
  }
  const all = [...text.matchAll(/CreateUnit\("unit-([^"]+)",\s*(\w+),\s*\{(\d+),\s*(\d+)\}/g)].map(m => [m[1], m[2] === 'PlayerNumNeutral' ? -1 : +m[2], +m[3], +m[4]])
  // Joueurs renumérotés à partir de 0, sans trou.
  const owners = [...new Set(all.map(u => u[1]))].filter(o => o >= 0 && (!kept || kept.includes(o))).sort((a, b) => a - b)
  // Rangées par propriétaire et par type : { "0/engineer": [x, y, x, y, …] }
  const units = {}
  for (const [name, owner, x, y] of all) {
    const type = PLANT.test(name) || name.startsWith('tree') ? 'tree' : name
    if (owner < 0 ? !NEUTRAL.test(type) : !owners.includes(owner)) continue
    ;(units[`${owner < 0 ? -1 : owners.indexOf(owner)}/${type}`] ??= []).push(x, y)
  }
  const stored = owners.map(p => ['Energy', 'Magma'].map(r => +(text.match(new RegExp(`Players\\[${p}\\]\\.${r}Stored = (\\d+)`))?.[1] ?? 0)))
  // Cases par plages : « 12g3x »
  maps[id] = { title, blurb, biome, ...(humans < 2 && { scenario: true }), w, h, tiles: tiles.join('').replace(/(.)\1*/g, (run, t) => run.length + t), units, stored }
  const n = {}; for (const t of tiles) n[t] = (n[t] ?? 0) + 1
  console.log(id, w, h, n, owners.length, 'joueurs')
}
writeFileSync(new URL('../src/data/classic-maps.json', import.meta.url), JSON.stringify(maps))
