// Ce que fait chaque unité à chaque cycle, selon son ordre en cours.
import { DEFS } from '../data/units.ts'
import { fight } from './combat.ts'
import { requested } from './economy.ts'
import { clearPath, evict, face, go, goTo, reach } from './movement.ts'
import { type Ent, HZ, isHotspot } from './types.ts'
import type { World } from './world.ts'
import { hypot } from '../util/math.ts'

/** Distance de poursuite, en cases, d'une unité sans ordre. */
const LEASH = 10

export function updateUnit(world: World, e: Ent) {
  const o = e.orders[0]
  if (e.phase >= 0) { fight(world, e); return } // termine son cycle de tir
  if (!o) return idle(world, e)
  const done = () => { e.orders.shift(); clearPath(e) }
  switch (o.t) {
    case 'move': if (goTo(world, e, o.x, o.y)) done(); return
    case 'amove':
      if (e.def.heals && heal(world, e)) return
      if (e.def.range && fight(world, e)) return
      if (goTo(world, e, o.x, o.y)) done()
      return
    case 'attack': {
      const g = world.get(o.id)
      if (!g || !world.isSeen(g, e.owner)) return done()
      e.auto = g.id; fight(world, e); return
    }
    case 'build': {
      const [w, h] = DEFS[o.type].size
      // Un allié a déjà commencé ce chantier : on l'aide.
      const there = world.get(world.occ[o.ty * world.w + o.tx])
      if (there && there.owner === e.owner && there.type === o.type && there.tx === o.tx && there.ty === o.ty) {
        e.orders[0] = { t: 'repair', id: there.id }; return
      }
      if (!world.canPlace(o.type, o.tx, o.ty)) return done()
      const near = hypot(Math.max(o.tx - e.x, 0, e.x - o.tx - w), Math.max(o.ty - e.y, 0, e.y - o.ty - h))
      if (near > 1) { if (go(world, e, o.tx, o.ty, 0.9, w, h) && near > 1.5) done(); return }
      const b = world.spawn(o.type, e.owner, o.tx, o.ty, true)
      b.seenBy |= 1 << e.owner
      evict(world, b)
      e.orders[0] = { t: 'repair', id: b.id }; clearPath(e)
      return
    }
    case 'repair': {
      const g = world.get(o.id)
      if (!g || g.owner !== e.owner || g === e || (g.progress < 0 && g.hp >= g.def.hp)) return done()
      if (world.dist(e.x, e.y, g) > 1.2) { if (reach(world, e, g, 0.9) && world.dist(e.x, e.y, g) > 1.6) done(); return }
      face(e, g.x, g.y); clearPath(e)
      e.work = g.id; e.want = requested(e.def.rate, g.def.cost)
      return
    }
    case 'harvest': {
      const g = world.get(o.id)
      if (!g || !(g.held[0] || g.held[1]) || (g.owner >= 0 && g.owner !== e.owner)) {
        done()
        const next = !e.orders.length && nearestResource(world, e, 10)
        if (next) e.orders.push({ t: 'harvest', id: next.id })
        return
      }
      if (world.dist(e.x, e.y, g) > 1.2) {
        const gaveUp = reach(world, e, g, 0.9) && world.dist(e.x, e.y, g) > 1.6
        if (!gaveUp && e.stuck < 3) return
        // Hors d'atteinte ou déjà entourée : on se rabat sur une autre ressource proche.
        done(); e.stuck = 0
        const next = !e.orders.length && g.owner < 0 && nearestResource(world, e, 14, -1, false, g.id)
        if (next) e.orders.push({ t: 'harvest', id: next.id })
        return
      }
      face(e, g.x, g.y); clearPath(e); e.stuck = 0; e.work = g.id
      // Recycler un de ses bâtiments ne rend que 50 % du magma.
      const own = g.owner >= 0, amount = requested(e.def.rate, g.held), p = world.players[e.owner]
      p.prod[0] += own ? 0 : amount[0]; p.prod[1] += own ? amount[1] / 2 : amount[1]
      g.held[0] -= amount[0]; g.held[1] -= amount[1]
      if (own) g.hp = Math.min(g.hp, Math.max(1, (g.def.hp * g.held[1]) / (g.def.cost[1] * HZ)))
      if (own ? g.held[1] <= 0 : g.held[0] <= 0 && g.held[1] <= 0) world.kill(g, null)
      return
    }
  }
}

/** La plus proche ressource que l'unité peut atteindre à pied, sauf `except`. */
export function nearestResource(world: World, e: Ent, range: number, res = -1, cheat = false, except = 0): Ent | undefined {
  const [ex, ey] = world.freeNear(e.x | 0, e.y | 0) ?? [e.x | 0, e.y | 0], home = world.region(ex, ey)
  let best: Ent | undefined, bd = range
  for (const g of world.ents.values()) {
    if (g.owner >= 0 || g.id === except || isHotspot(g.type) || (res >= 0 && !g.held[res])) continue
    if (!cheat && !world.players[e.owner].explored[world.cell(g.x, g.y)]) continue
    const d = world.dist(e.x, e.y, g); if (d < bd && world.touches(g.tx, g.ty, g.def.size, home)) { bd = d; best = g }
  }
  return best
}

function idle(world: World, e: Ent) {
  if (e.def.heals) { heal(world, e); return }
  if (e.def.range) { guard(world, e); return }
  if (e.type === 'engineer' && (world.tick + e.id) % 15 === 0) { // AutoRepairRange = 5
    let best: Ent | undefined, bd = 5
    for (const g of world.ents.values()) {
      if (g.owner !== e.owner || g === e || g.def.kind === 'infantry' || (g.progress < 0 && g.hp >= g.def.hp)) continue
      const d = world.dist(e.x, e.y, g); if (d < bd) { bd = d; best = g }
    }
    if (best) e.orders.push({ t: 'repair', id: best.id })
  }
}

/** Une unité postée poursuit l'ennemi sans trop s'éloigner, puis revient. */
function guard(world: World, e: Ent) {
  const { x, y } = e
  if (fight(world, e)) {
    e.post ??= { x, y }
    if (e.phase >= 0 || hypot(e.x - e.post.x, e.y - e.post.y) < LEASH) return
    e.auto = 0
    e.orders.push({ t: 'move', ...e.post })
  } else if (e.post && hypot(x - e.post.x, y - e.post.y) > 1.5) e.orders.push({ t: 'amove', ...e.post })
  else return
  e.post = null
  clearPath(e)
}

function heal(world: World, e: Ent): boolean {
  let best: Ent | undefined, bd = 6
  for (const g of world.near(e.x, e.y, 6)) {
    if (g.owner !== e.owner || g === e || g.def.kind !== 'infantry' || g.hp >= g.def.hp) continue
    const d = hypot(g.x - e.x, g.y - e.y); if (d < bd) { bd = d; best = g }
  }
  if (!best) return false
  if (bd > 1.3) { go(world, e, best.x, best.y, 1); return true }
  face(e, best.x, best.y)
  if ((world.tick + e.id) % 9 === 0) { best.hp = Math.min(best.def.hp, best.hp + 1); world.events.push({ t: 'heal', e: best }) }
  e.work = best.id
  return true
}
