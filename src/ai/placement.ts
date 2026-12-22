// Choix d'un emplacement de construction pour l'IA.
import { DEFS } from '../data/units.ts'
import { isHotspot, type Ent } from '../sim/types.ts'
import type { World } from '../sim/world.ts'

export function findSite(s: World, me: number, type: string, e: Ent, mine: Ent[]): [number, number] | null {
  const home = mine.find(b => b.type === 'vault') ?? mine.find(b => b.def.kind === 'building') ?? e
  if (type === 'magmapump') {
    const spots = [...s.ents.values()].filter(h => isHotspot(h.type) && s.canPlace(type, h.tx, h.ty))
      .sort((a, b) => score(a) - score(b))
    function score(h: Ent) { return Math.hypot(h.x - home.x, h.y - home.y) + (h.type === 'weakhotspot' ? 8 : 0) }
    const spot = spots.find(h => { // accessible à pied ?
      const p = s.paths.find(e, h.tx, h.ty, 0.9, 2, 2), n = p.length
      return n ? s.dist(p[n - 2], p[n - 1], h) < 1.5 : s.dist(e.x, e.y, h) < 1.5
    })
    return spot ? [spot.tx, spot.ty] : null
  }
  // Près du coffre d'abord ; faute de place, plus loin, puis en serrant les bâtiments.
  for (const [radius, margin] of [[18, 1], [40, 1], [40, 0]]) {
    const at = searchAround(s, me, type, e, home, radius, margin)
    if (at) return at
  }
  return null
}

/** Meilleure place dans un carré autour de `home`, avec `margin` cases libres autour des bâtiments voisins. */
function searchAround(s: World, me: number, type: string, e: Ent, home: Ent, radius: number, margin: number): [number, number] | null {
  const { size, range } = DEFS[type], [w, h] = size
  const cx = Math.round(home.x - w / 2), cy = Math.round(home.y - h / 2)
  const zone = s.region(...(s.freeNear(e.x | 0, e.y | 0) ?? [0, 0]))
  // Les tourelles se placent côté ennemi.
  const foe = range ? [...s.ents.values()].find(o => o.owner === 1 - me && o.type === 'vault') : undefined
  const crowdedBy = (x: number, y: number) => {
    for (let j = Math.max(0, y - margin); j < Math.min(s.h, y + h + margin); j++) for (let i = Math.max(0, x - margin); i < Math.min(s.w, x + w + margin); i++) {
      const o = s.occ[j * s.w + i]
      if (o && s.ents.get(o)!.owner >= 0) return true
    }
    return false
  }
  let best: [number, number] | null = null, bs = Infinity
  for (let y = Math.max(0, cy - radius); y <= Math.min(s.h - h, cy + radius); y++) for (let x = Math.max(0, cx - radius); x <= Math.min(s.w - w, cx + radius); x++) {
    let d = Math.hypot(x - cx, y - cy)
    if (foe) d = Math.abs(d - 7) * 3 + Math.hypot(x - foe.x, y - foe.y)
    if (d >= bs || !s.canPlace(type, x, y, radius > 18 ? -1 : me) || crowdedBy(x, y) || !s.touches(x, y, size, zone)) continue
    bs = d; best = [x, y]
  }
  return best
}
