// État du monde : entités, joueurs et grilles d'occupation. Aucune règle de jeu ici, seulement
// de quoi lire et modifier cet état ; les systèmes voisins (économie, combat…) s'en servent.
import { DEFS } from '../data/units.ts'
import { Pathfinder } from './pathfinding.ts'
import { HZ, isHotspot, isStatic, type Ent, type Ev, type MapData, type Player, type Shot } from './types.ts'
import { hypot } from '../util/math.ts'

export class World {
  w: number
  h: number
  tiles: string
  tick = 0
  ents = new Map<number, Ent>()
  players: Player[] = []
  shots: Shot[] = []
  /** Ce qui s'est passé depuis la dernière lecture ; vidé par l'affichage. */
  events: Ev[] = []
  /** équipe gagnante, -1 tant que la partie dure */
  winner = -1
  /** id de l'objet fixe occupant la case, 0 = libre */
  occ: Int32Array
  /** id du point chaud présent sur la case, 0 = aucun */
  hot: Int32Array
  /** unités mobiles rangées par case, pour les recherches de proximité */
  buckets: Ent[][]
  paths: Pathfinder
  /** calculs de chemin encore permis pendant ce cycle */
  pathBudget = 0
  private regions: Int32Array | null = null
  private regionSizes: number[] = [0]
  private nextId = 1
  private seed: number

  /** `teams` : équipe de chaque joueur, -1 pour une base laissée vide ; par défaut, chacun pour soi. */
  constructor(map: MapData, seed = 1, teams = map.stored.map((_, i) => i)) {
    this.w = map.w; this.h = map.h; this.tiles = map.tiles; this.seed = seed
    const n = map.w * map.h
    this.occ = new Int32Array(n); this.hot = new Int32Array(n)
    this.buckets = Array.from({ length: n }, () => [])
    this.paths = new Pathfinder(this)
    for (const [i, s] of map.stored.entries()) {
      const team = teams[i], mate = this.players.find(p => p.team === team)
      // Certaines cartes démarrent à 0 : on garantit de quoi lancer une première centrale et une pompe.
      this.players.push({
        team, out: team < 0,
        stored: [Math.max(s[0], 2000) * HZ, Math.max(s[1], 1000) * HZ], cap: [0, 0], prod: [0, 0], want: [0, 0], used: [0, 0],
        visible: mate?.visible ?? new Uint8Array(n), explored: mate?.explored ?? new Uint8Array(n), kills: 0, lost: 0, made: 0, total: [0, 0],
      })
    }
    // Les points chauds d'abord : une pompe se pose dessus.
    const units = [...map.units].sort((a, b) => +isHotspot(b[0]) - +isHotspot(a[0]))
    for (const [t, owner, x, y] of units) {
      const type = t.startsWith('tree') ? 'tree' : t
      if (DEFS[type] && (owner < 0 || teams[owner] >= 0)) this.spawn(type, owner, x, y)
    }
  }

  rand() { // mulberry32
    let t = (this.seed = (this.seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  // --- Entités

  get(id: number) { const e = this.ents.get(id); return e && !e.dead ? e : undefined }

  allied(a: number, b: number) { return a === b || (a >= 0 && b >= 0 && this.players[a].team === this.players[b].team) }

  owned(p: number) { return [...this.ents.values()].filter(e => e.owner === p) }

  spawn(type: string, owner: number, tx: number, ty: number, building = false): Ent {
    const def = DEFS[type], [w, h] = def.size
    const e: Ent = {
      id: this.nextId++, type, def, owner, x: tx + w / 2, y: ty + h / 2, px: 0, py: 0, tx, ty,
      hp: building ? 1 : def.hp, held: [def.cost[0] * HZ, def.cost[1] * HZ],
      dir: Math.PI / 2, aim: Math.PI / 2, orders: [], auto: 0, path: [], pathKey: '', repath: 0, moving: false,
      stuck: 0, probe: { x: 0, y: 0, tick: -99 }, post: null,
      phase: -1, progress: building ? 0 : -1, efficiency: 1, under: '', queue: [], trained: 0, rally: null,
      want: null, got: [0, 0], work: 0, fix: 0, seenBy: 0, lastHit: -9999, dead: false,
    }
    e.px = e.x; e.py = e.y
    if (type === 'magmapump') {
      const spot = this.get(this.hotAt(tx, ty))
      if (spot) { e.under = spot.type; e.efficiency = spot.type === 'weakhotspot' ? 0.5 : 1; this.remove(spot) }
      else { e.under = 'hotspot' } // pompe posée d'office par la carte
    }
    this.ents.set(e.id, e)
    if (isStatic(def)) this.stamp(e, e.id)
    return e
  }

  private remove(e: Ent) {
    e.dead = true
    if (isStatic(e.def)) this.stamp(e, 0)
    this.ents.delete(e.id)
  }

  kill(e: Ent, by: Ent | null) {
    if (e.dead) return
    this.remove(e)
    this.events.push({ t: 'die', e })
    if (e.owner >= 0) this.players[e.owner].lost++
    if (by && by.owner >= 0) this.players[by.owner].kills++
    if (e.type === 'magmapump') this.spawn(e.under, -1, e.tx, e.ty) // le point chaud réapparaît
  }

  private stamp(e: Ent, v: number) {
    this.regions = null
    const grid = isHotspot(e.type) ? this.hot : this.occ
    for (let j = 0; j < e.def.size[1]; j++) for (let i = 0; i < e.def.size[0]; i++) {
      const x = e.tx + i, y = e.ty + j
      if (x < this.w && y < this.h && (v || grid[y * this.w + x] === e.id)) grid[y * this.w + x] = v
    }
  }

  // --- Grilles

  refreshBuckets() {
    for (const b of this.buckets) if (b.length) b.length = 0
    for (const e of this.ents.values()) if (!isStatic(e.def)) this.buckets[this.cell(e.x, e.y)].push(e)
  }

  cell(x: number, y: number) {
    return Math.min(this.h - 1, Math.max(0, y | 0)) * this.w + Math.min(this.w - 1, Math.max(0, x | 0))
  }

  *near(x: number, y: number, r: number): Generator<Ent> {
    const x0 = Math.max(0, (x - r) | 0), x1 = Math.min(this.w - 1, (x + r) | 0)
    const y0 = Math.max(0, (y - r) | 0), y1 = Math.min(this.h - 1, (y + r) | 0)
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const e of this.buckets[j * this.w + i]) if (!e.dead) yield e
  }

  blocked(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true
    const i = y * this.w + x, t = this.tiles[i]
    return t === 'x' || t === 'w' || this.occ[i] !== 0
  }

  /** Zone praticable à pied contenant la case, 0 si elle est bloquée. Deux cases de même zone se rejoignent. */
  region(x: number, y: number) {
    if (this.blocked(x, y)) return 0
    this.regions ??= this.findRegions()
    return this.regions[y * this.w + x]
  }

  /** Nombre de cases de la zone. */
  regionSize(zone: number) { return this.regionSizes[zone] }

  private findRegions() {
    const { w } = this, zone = new Int32Array(w * this.h)
    let count = 0
    this.regionSizes = [0]
    for (let start = 0; start < zone.length; start++) {
      if (zone[start] || this.blocked(start % w, (start / w) | 0)) continue
      zone[start] = ++count
      this.regionSizes[count] = 1
      // Quatre voisins suffisent : les unités ne coupent pas les angles.
      for (const queue = [start]; queue.length;) {
        const n = queue.pop()!, x = n % w, y = (n / w) | 0
        for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const m = j * w + i
          if (!this.blocked(i, j) && !zone[m]) { zone[m] = count; this.regionSizes[count]++; queue.push(m) }
        }
      }
    }
    return zone
  }

  /** L'emprise borde-t-elle cette zone ? */
  touches(tx: number, ty: number, [w, h]: readonly number[], zone: number) {
    for (let i = 0; i < w; i++) if (this.region(tx + i, ty - 1) === zone || this.region(tx + i, ty + h) === zone) return true
    for (let j = 0; j < h; j++) if (this.region(tx - 1, ty + j) === zone || this.region(tx + w, ty + j) === zone) return true
    return false
  }

  /** Une unité à l'arrêt encombre-t-elle la case ? */
  crowded(x: number, y: number) {
    return this.buckets[y * this.w + x].some(e => e.def.kind !== 'air' && !e.path.length && (!e.orders.length || e.phase >= 0 || e.orders[0].t === 'repair' || e.orders[0].t === 'harvest'))
  }

  hotAt(tx: number, ty: number) { return this.hot[ty * this.w + tx] ?? 0 }

  freeNear(x: number, y: number): [number, number] | null {
    for (let r = 0; r < 12; r++) {
      let best: [number, number] | null = null, bd = Infinity
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || this.blocked(x + i, y + j)) continue
        const d = i * i + j * j; if (d < bd) { bd = d; best = [x + i, y + j] }
      }
      if (best) return best
    }
    return null
  }

  /** Distance en cases entre un point et l'emprise d'une entité */
  dist(x: number, y: number, e: Ent) {
    if (!isStatic(e.def)) return Math.max(0, hypot(e.x - x, e.y - y) - 0.5)
    const [w, h] = e.def.size
    return hypot(Math.max(e.tx - x, 0, x - e.tx - w), Math.max(e.ty - y, 0, y - e.ty - h))
  }

  /** Distance entre deux entités, la même dans les deux sens : un bâtiment compte depuis son bord. */
  between(a: Ent, b: Ent) {
    if (!isStatic(a.def)) return this.dist(a.x, a.y, b)
    if (!isStatic(b.def)) return this.dist(b.x, b.y, a)
    const [aw, ah] = a.def.size, [bw, bh] = b.def.size
    return hypot(Math.max(a.tx - b.tx - bw, 0, b.tx - a.tx - aw), Math.max(a.ty - b.ty - bh, 0, b.ty - a.ty - ah))
  }

  /** `player` limite aux cases explorées ; -1 = sans limite (l'IA voit les points chauds, comme dans l'original). */
  canPlace(type: string, tx: number, ty: number, player = -1): boolean {
    const [w, h] = DEFS[type].size, known = (i: number) => player < 0 || !!this.players[player].explored[i]
    if (type === 'magmapump') {
      const s = this.get(this.hotAt(tx, ty))
      return !!s && s.tx === tx && s.ty === ty && !this.occ[ty * this.w + tx] && known(ty * this.w + tx)
    }
    for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) {
      const i = y * this.w + x
      if (this.blocked(x, y) || this.hot[i] || this.tiles[i] === 'r' || !known(i)) return false
    }
    return true
  }

  isSeen(g: Ent, p: number) {
    const v = this.players[p].visible
    if (!isStatic(g.def)) return !!v[this.cell(g.x, g.y)]
    for (let j = 0; j < g.def.size[1]; j++) for (let i = 0; i < g.def.size[0]; i++)
      if (v[(g.ty + j) * this.w + g.tx + i]) return true
    return false
  }
}
