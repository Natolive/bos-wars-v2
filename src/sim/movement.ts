// Déplacement, orientation et espacement des unités.
import { type Ent, HZ, isStatic, TILE } from './types.ts'
import type { World } from './world.ts'

export function turn(e: Ent, a: number) {
  const diff = Math.atan2(Math.sin(a - e.aim), Math.cos(a - e.aim))
  e.aim += Math.max(-0.25, Math.min(0.25, diff))
}

export function clearPath(e: Ent) { e.path = []; e.pathKey = ''; e.repath = 0 }

export function face(e: Ent, x: number, y: number) { e.dir = e.aim = Math.atan2(y - e.y, x - e.x) }

export function reach(world: World, e: Ent, g: Ent, range: number) {
  return isStatic(g.def) ? go(world, e, g.tx, g.ty, range, g.def.size[0], g.def.size[1]) : go(world, e, g.x, g.y, range)
}

/** Point au sol ; s'il tombe sur un objet fixe, on vise son bord. */
export function goTo(world: World, e: Ent, x: number, y: number) {
  const g = e.def.kind === 'air' ? undefined : world.get(world.occ[world.cell(x, y)])
  return g ? reach(world, e, g, 0.9) : go(world, e, x, y)
}

/** Avance vers un rectangle (ou un point si w = 0). Vrai quand l'unité ne peut plus s'approcher. */
export function go(world: World, e: Ent, x: number, y: number, range = 0.12, w = 0, h = 0): boolean {
  const left = () => Math.hypot(Math.max(x - e.x, 0, e.x - x - w), Math.max(y - e.y, 0, e.y - y - h))
  if (left() <= range) return true
  if (e.def.kind === 'air') return advance(e, Math.min(x + w, Math.max(x, e.x)), Math.min(y + h, Math.max(y, e.y))) && left() <= range
  const key = `${x | 0},${y | 0},${range.toFixed(1)}`
  if (e.pathKey !== key || world.tick >= e.repath) {
    const fresh = e.pathKey === '' || w > 0 || !e.path.length
    if (world.pathBudget > 0 && (fresh || world.tick >= e.repath)) {
      world.pathBudget--
      e.path = world.paths.find(e, x, y, range, w, h); e.pathKey = key
      e.repath = world.tick + 45 + (e.id % 30)
      if (!e.path.length) return true
    } else if (!e.path.length) return false
  }
  const wx = e.path[0], wy = e.path[1]
  if (wx === undefined) return true
  if (world.blocked(wx | 0, wy | 0)) { e.repath = 0; e.path = []; e.pathKey = ''; return false }
  probe(world, e)
  if (advance(e, wx, wy)) { e.path.splice(0, 2); if (!e.path.length) return true }
  // Place déjà prise : près du but on s'arrête là.
  if (world.buckets[world.cell(wx, wy)].some(o => o !== e && !o.moving && !o.orders.length) && left() < 1.2 && !w) return true
  return e.stuck >= 3 && left() < 3 && !w
}

/** Mesure chaque seconde l'avancée réelle, une fois les bousculades comptées ; bloquée, l'unité cherche un autre chemin. */
function probe(world: World, e: Ent) {
  const since = world.tick - e.probe.tick
  if (since < HZ) return
  const expected = (e.def.speed / TILE) * HZ, moved = Math.hypot(e.x - e.probe.x, e.y - e.probe.y)
  e.stuck = since === HZ && moved < expected * 0.25 ? e.stuck + 1 : 0
  if (e.stuck) e.repath = 0
  e.probe = { x: e.x, y: e.y, tick: world.tick }
}

/** Vrai si le point est atteint. */
function advance(e: Ent, x: number, y: number): boolean {
  const v = e.def.speed / TILE, dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy)
  e.moving = true
  const a = Math.atan2(dy, dx), diff = Math.atan2(Math.sin(a - e.dir), Math.cos(a - e.dir))
  e.dir += Math.max(-0.22, Math.min(0.22, diff))
  if (!e.auto) turn(e, e.dir)
  if (d <= v) { e.x = x; e.y = y; return true }
  const k = Math.abs(diff) > 1.2 && e.def.kind === 'vehicle' ? 0.35 : 1 // les véhicules ralentissent en virage serré
  e.x += (dx / d) * v * k; e.y += (dy / d) * v * k
  return false
}

export function evict(world: World, b: Ent) {
  for (const u of world.near(b.x, b.y, 6)) {
    if (u.def.kind === 'air' || !world.blocked(u.x | 0, u.y | 0)) continue
    const s = world.freeNear(u.x | 0, u.y | 0)
    if (s) { u.x = s[0] + 0.5; u.y = s[1] + 0.5; clearPath(u) }
  }
}

const YIELD = 0.05
const isFree = (e: Ent) => !e.orders.length && !e.auto && !e.work && !e.moving

/** Écarte les unités qui se chevauchent sans les pousser dans un mur. */
export function separateUnits(world: World) {
  world.refreshBuckets()
  for (const e of world.ents.values()) {
    if (isStatic(e.def) || e.work) continue
    const air = e.def.kind === 'air'
    let ox = 0, oy = 0
    for (const o of world.near(e.x, e.y, 1.6)) {
      if (o === e || (o.def.kind === 'air') !== air) continue
      const min = e.def.radius + o.def.radius
      let dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy)
      if (d >= min) continue
      if (d < 0.01) { dx = Math.cos(e.id); dy = Math.sin(e.id); d = 1 }
      // Une unité inactive s'efface sur le côté devant une alliée en marche, qui garde son cap.
      const ally = o.owner === e.owner
      if (ally && o.moving && isFree(e)) {
        const side = Math.sign(Math.cos(o.dir) * dy - Math.sin(o.dir) * dx) || 1
        ox -= Math.sin(o.dir) * side * YIELD; oy += Math.cos(o.dir) * side * YIELD
        continue
      }
      const k = ((min - d) / min) * (ally && e.moving && isFree(o) ? 0.03 : 0.09)
      ox += (dx / d) * k; oy += (dy / d) * k
    }
    if (!ox && !oy) continue
    const nx = Math.min(world.w - 0.3, Math.max(0.3, e.x + ox)), ny = Math.min(world.h - 0.3, Math.max(0.3, e.y + oy))
    if (air || !world.blocked(nx | 0, e.y | 0)) e.x = nx
    if (air || !world.blocked(e.x | 0, ny | 0)) e.y = ny
  }
}
