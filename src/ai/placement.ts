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
  const [w, h] = DEFS[type].size
  const cx = Math.round(home.x - w / 2), cy = Math.round(home.y - h / 2)
  // Les tourelles se placent côté ennemi.
  const foe = [...s.ents.values()].find(o => o.owner === 1 - me && o.type === 'vault')
  let best: [number, number] | null = null, bs = Infinity
  for (let y = cy - 18; y <= cy + 18; y++) for (let x = cx - 18; x <= cx + 18; x++) {
    let d = Math.hypot(x - cx, y - cy)
    if (foe && DEFS[type].range) d = Math.abs(d - 7) * 3 + Math.hypot(x - foe.x, y - foe.y)
    if (d >= bs || !s.canPlace(type, x, y, me)) continue
    // Une case libre tout autour pour laisser circuler les unités.
    let ok = true
    for (let j = y - 1; j <= y + h && ok; j++) for (let i = x - 1; i <= x + w; i++) {
      const o = s.occ[j * s.w + i]
      if (i >= 0 && j >= 0 && i < s.w && j < s.h && o && s.ents.get(o)!.owner >= 0) { ok = false; break }
    }
    if (ok) { bs = d; best = [x, y] }
  }
  return best
}
