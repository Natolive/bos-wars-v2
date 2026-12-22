// Convertit des cartes Bos Wars 2.8 en src/data/classic-maps.json.
// Usage : npm run maps -- /chemin/vers/boswars-2.8-src
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2]
if (!root) throw new Error('Usage: npm run maps -- <boswars-2.8-src>')
const MAPS = {
  // Bases reliées par la terre sans devoir déboiser : l'IA doit pouvoir attaquer.
  battlefield: 'Champ de bataille',
  canyon: 'Canyon',
  river: 'La rivière',
  'volcanic-grounds': 'Terres volcaniques',
}

const types = {}
const loadTypes = file => {
  const re = /patchType\("([^"]+)",[^,]+,\s*(\d+),\s*(\d+),\s*\{([^}]*)\}/g
  for (const m of readFileSync(file, 'utf8').matchAll(re))
    types[m[1]] = { w: +m[2], h: +m[3], f: m[4].match(/0x[0-9a-f]+|\d+/gi).map(Number) }
}
for (const f of readdirSync(join(root, 'patches'))) if (f.endsWith('.lua')) loadTypes(join(root, 'patches', f))

const maps = {}
for (const [id, title] of Object.entries(MAPS)) {
  const dir = join(root, 'maps', id + '.map')
  if (existsSync(join(dir, 'patch.lua'))) loadTypes(join(dir, 'patch.lua'))
  const text = readdirSync(dir).filter(f => /\.(lua|sms|smp)$/.test(f)).map(f => readFileSync(join(dir, f), 'utf8')).join('\n')
  const [, w, h] = text.match(/PresentMap\([^\n]*?",\s*\d+,\s*(\d+),\s*(\d+)/).map(Number)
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
  const units = [...text.matchAll(/CreateUnit\("unit-([^"]+)",\s*(\w+),\s*\{(\d+),\s*(\d+)\}/g)]
    .map(m => [m[1], m[2] === 'PlayerNumNeutral' ? -1 : +m[2], +m[3], +m[4]])
    .filter(u => u[1] < 2)
  const stored = [0, 1].map(p => ['Energy', 'Magma'].map(r => +(text.match(new RegExp(`Players\\[${p}\\]\\.${r}Stored = (\\d+)`))?.[1] ?? 0)))
  maps[id] = { title, w, h, tiles: tiles.join(''), units, stored }
  const n = {}; for (const t of tiles) n[t] = (n[t] ?? 0) + 1
  console.log(id, w, h, n, units.length, 'unités', stored)
}
writeFileSync(new URL('../src/data/classic-maps.json', import.meta.url), JSON.stringify(maps))
