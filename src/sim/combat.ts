// Ciblage, tirs, projectiles et dégâts.
import type { Def } from '../data/units.ts'
import { clearPath, reach, turn } from './movement.ts'
import { type Ent, TILE } from './types.ts'
import type { World } from './world.ts'
import { atan2, cos, hypot, sin } from '../util/math.ts'

/** Rayon dans lequel une unité inactive vient en aide à une alliée. */
const HELP_RANGE = 7

export function canHit(d: Def, g: Ent) { return !!d.range && (g.def.kind === 'air' ? d.hitsAir : d.hitsLand) }

function acquire(world: World, e: Ent): Ent | undefined {
  const reach = Math.max(e.def.range, e.def.kind === 'building' ? 0 : 6) // ReactionRange = 6
  let best: Ent | undefined, bs = Infinity
  const consider = (g: Ent, bonus: number) => {
    if (g.owner < 0 || world.allied(g.owner, e.owner) || !canHit(e.def, g)) return
    const d = world.between(e, g)
    if (d > reach || !world.isSeen(g, e.owner)) return
    // À distance égale : ce que l'arme entame vraiment, ce qui est déjà à portée, ce qui est presque mort.
    const { dmg, pierce, range } = e.def, useful = (Math.max(dmg - g.def.armor, 1) + pierce) / (dmg + pierce)
    const s = d + bonus + (1 - useful) * 3 + (d > range ? 2 : 0) + g.hp / g.def.hp
    if (s < bs) { bs = s; best = g }
  }
  for (const g of world.near(e.x, e.y, reach + 2)) consider(g, g.def.range ? 0 : 3)
  if (!best) for (const g of world.ents.values()) if (g.def.kind === 'building') consider(g, g.def.range ? 0 : 8)
  return best
}

/** Renvoie vrai si l'unité est occupée à combattre. */
export function fight(world: World, e: Ent): boolean {
  const d = e.def
  let g = world.get(e.auto)
  const forced = e.orders[0]?.t === 'attack'
  if (g && !forced && (!world.isSeen(g, e.owner) || world.between(e, g) > Math.max(d.range, 6) + 2)) g = undefined
  if (!forced && (!g || !g.def.range || e.stuck > 1) && (world.tick + e.id) % 8 === 0) g = acquire(world, e) ?? g
  e.auto = g?.id ?? 0
  if (g) turn(e, atan2(g.y - e.y, g.x - e.x))
  if (e.phase < 0) {
    if (!g) return false
    if (world.between(e, g) > d.range) {
      if (d.kind === 'building') { e.auto = 0; return false }
      reach(world, e, g, d.range - 0.3)
      return true
    }
    clearPath(e); e.phase = 0
  }
  if (d.kind === 'infantry' || d.kind === 'air') e.dir = e.aim
  if (d.shots.includes(e.phase) && g && world.between(e, g) <= d.range + 1) shoot(world, e, g)
  if (++e.phase >= d.period) e.phase = -1
  return true
}

function shoot(world: World, e: Ent, g: Ent) {
  // On vise le point le plus proche de l'emprise, comme NearestOfUnit.
  let tx = g.x, ty = g.y
  if (g.def.kind === 'building') {
    tx = Math.min(g.tx + g.def.size[0] - 0.4, Math.max(g.tx + 0.4, e.x)); ty = Math.min(g.ty + g.def.size[1] - 0.4, Math.max(g.ty + 0.4, e.y))
  }
  world.events.push({ t: 'fire', e, x: tx, y: ty, missile: e.def.missile })
  if (e.def.missile === 'bullet') { hit(world, e, g); return }
  const dur = Math.max(1, hypot(tx - e.x, ty - e.y) / (e.type === 'cannon' ? 20 / TILE : 16 / TILE))
  world.shots.push({ x: e.x, y: e.y, sx: e.x, sy: e.y, ex: tx, ey: ty, px: e.x, py: e.y, t: 0, dur, src: e, target: g.id, missile: e.def.missile })
}

export function updateShots(world: World) {
  world.shots = world.shots.filter(s => {
    s.px = s.x; s.py = s.y
    const k = Math.min(1, ++s.t / s.dur)
    s.x = s.sx + (s.ex - s.sx) * k; s.y = s.sy + (s.ey - s.sy) * k
    if (k < 1) return true
    world.events.push({ t: 'impact', x: s.x, y: s.y, missile: s.missile })
    const hits = new Set<Ent>()
    for (const g of world.near(s.x, s.y, 1.5)) if (hypot(g.x - s.x, g.y - s.y) < 0.8) hits.add(g)
    const b = world.get(world.occ[world.cell(s.x, s.y)]); if (b) hits.add(b)
    // Contrairement à l'original, pas de tir ami.
    for (const g of hits) if (g.owner >= 0 && !world.allied(g.owner, s.src.owner) && canHit(s.src.def, g)) hit(world, s.src, g)
    return false
  })
}

/** CalculateDamage (missile.cpp) */
export function damage(world: World, a: Def, b: Def) {
  const n = Math.max(a.dmg - b.armor, 1) + a.pierce
  return n - Math.floor(world.rand() * Math.floor((n + 2) / 2))
}

/** Une unité inactive riposte ; si le tireur est hors de vue, elle va le chercher. */
function respond(world: World, e: Ent, src: Ent) {
  if (e.orders.length || e.auto || !canHit(e.def, src)) return
  if (world.isSeen(src, e.owner) && world.between(e, src) <= Math.max(e.def.range, 6) + 2) { e.auto = src.id; return }
  if (src.def.kind === 'building') return // un canon tire de trop loin pour charger seul
  e.post ??= { x: e.x, y: e.y }
  e.orders.push({ t: 'amove', x: src.x, y: src.y })
}

function hit(world: World, src: Ent, g: Ent) {
  if (g.dead) return
  g.hp -= damage(world, src.def, g.def); g.lastHit = world.tick
  world.events.push({ t: 'hurt', e: g })
  if (!src.dead) for (const ally of world.near(g.x, g.y, HELP_RANGE)) if (ally !== g && world.allied(ally.owner, g.owner)) respond(world, ally, src)
  if (g.hp <= 0) return world.kill(g, src)
  if (src.dead || g.def.kind === 'building' || g.orders.length) return
  if (canHit(g.def, src)) respond(world, g, src)
  else if (!g.def.range) { // les unités non armées s'éloignent
    const a = atan2(g.y - src.y, g.x - src.x)
    g.orders.push({ t: 'move', x: Math.min(world.w - 1, Math.max(1, g.x + cos(a) * 5)), y: Math.min(world.h - 1, Math.max(1, g.y + sin(a) * 5)) })
  }
}
