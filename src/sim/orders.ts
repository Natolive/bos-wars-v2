// Ordres donnés aux unités et files de production.
import { canHit } from './combat.ts'
import { clearPath } from './movement.ts'
import { DEFS } from '../data/units.ts'
import { type Ent, isStatic, type Order } from './types.ts'
import type { World } from './world.ts'
import { cos, hypot, sin } from '../util/math.ts'

/** Longueur maximale d'une file de production. */
export const MAX_QUEUE = 8

export function issueOrder(world: World, ids: Iterable<number>, o: Order, queued = false) {
  const es = [...ids].map(i => world.get(i)).filter((e): e is Ent => !!e && !isStatic(e.def))
  // Formation : on répartit les arrivées en spirale autour du point visé.
  const spots = o.t === 'move' || o.t === 'amove' ? nearestFirst(es, formation(world, o.x, o.y, es)) : []
  es.forEach((e, i) => {
    if ((o.t === 'build' && e.type !== 'engineer') || (o.t === 'repair' && e.type !== 'engineer')) return
    if (o.t === 'harvest' && !e.def.worker) return
    if (o.t === 'attack') { const g = world.get(o.id); if (!g || !canHit(e.def, g)) return }
    const mine = spots.length ? { ...o, x: spots[i][0], y: spots[i][1] } as Order : { ...o }
    if (!queued) e.orders = []
    e.orders.push(mine); e.auto = 0; e.stuck = 0; e.post = null; if (!queued) clearPath(e)
  })
}

function formation(world: World, x: number, y: number, es: Ent[]): [number, number][] {
  const gap = Math.max(...es.map(e => e.def.radius), 0.3) * 2.2
  const ground = es.some(e => e.def.kind !== 'air')
  const out: [number, number][] = [], steps = ground ? walkFrom(world, x, y, Math.ceil(gap * Math.sqrt(es.length)) + 6) : null
  for (let k = 0; out.length < es.length && k < es.length * 8 + 40; k++) {
    const r = gap * Math.sqrt(k) * 0.9, a = k * 2.39996
    const sx = x + cos(a) * r, sy = y + sin(a) * r
    if (sx < 0 || sy < 0 || sx >= world.w || sy >= world.h) continue
    // Ni sur un obstacle, ni de l'autre côté d'une falaise.
    if (steps && k && !((steps.get(world.cell(sx, sy)) ?? Infinity) <= r * 1.6 + 2)) continue
    out.push([sx, sy])
  }
  while (out.length < es.length) out.push([x, y])
  return out
}

/** Nombre de pas depuis un point vers chaque case alentour. */
function walkFrom(world: World, x: number, y: number, max: number) {
  const steps = new Map<number, number>(), start = world.freeNear(x | 0, y | 0)
  if (!start) return steps
  let front = [start]
  steps.set(world.cell(...start), 0)
  for (let n = 1; n <= max && front.length; n++) {
    const next: [number, number][] = []
    for (const [i, j] of front) for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (world.blocked(a, b) || steps.has(b * world.w + a)) continue
      steps.set(b * world.w + a, n); next.push([a, b])
    }
    front = next
  }
  return steps
}

/** Donne à chaque unité la place libre la plus proche d'elle, pour limiter les croisements. */
function nearestFirst(es: Ent[], spots: [number, number][]) {
  const free = [...spots]
  return es.map(e => {
    let best = 0
    free.forEach(([x, y], i) => { if (hypot(x - e.x, y - e.y) < hypot(free[best][0] - e.x, free[best][1] - e.y)) best = i })
    return free.splice(best, 1)[0]
  })
}

export function stopUnits(world: World, ids: Iterable<number>) {
  for (const i of ids) { const e = world.get(i); if (e) { e.orders = []; e.auto = 0; e.post = null; clearPath(e) } }
}

/** Bâtiment prévu mais pas commencé, et les ingénieurs qui en ont reçu l'ordre. */
export interface Plan { type: string; tx: number; ty: number; crew: number[] }

export function plannedBuilds(world: World, owner: number): Plan[] {
  const plans = new Map<string, Plan>()
  for (const e of world.ents.values()) if (e.owner === owner) for (const o of e.orders) {
    if (o.t !== 'build') continue
    const site = world.get(world.occ[o.ty * world.w + o.tx])
    if (site && site.owner === owner && site.type === o.type && site.tx === o.tx && site.ty === o.ty) continue // déjà en chantier
    const key = `${o.type},${o.tx},${o.ty}`, plan = plans.get(key)
    if (plan) plan.crew.push(e.id)
    else plans.set(key, { type: o.type, tx: o.tx, ty: o.ty, crew: [e.id] })
  }
  return [...plans.values()]
}

/** L'emprise d'un bâtiment recouvre-t-elle celle d'un bâtiment prévu ? */
export function overlapsPlan(plans: Plan[], tx: number, ty: number, [w, h]: readonly number[]) {
  return plans.some(p => { const [pw, ph] = DEFS[p.type].size; return tx < p.tx + pw && p.tx < tx + w && ty < p.ty + ph && p.ty < ty + h })
}

/** Retire un bâtiment prévu à tous les ingénieurs du joueur, sans toucher à leurs autres ordres. */
export function cancelPlan(world: World, owner: number, type: string, tx: number, ty: number) {
  for (const e of world.ents.values()) {
    if (e.owner !== owner) continue
    const first = e.orders[0]
    e.orders = e.orders.filter(o => !(o.t === 'build' && o.type === type && o.tx === tx && o.ty === ty))
    if (e.orders[0] !== first) clearPath(e)
  }
}

export function queueTraining(world: World, id: number, type: string) {
  const e = world.get(id)
  if (e && e.progress < 0 && e.def.trains.includes(type) && e.queue.length < MAX_QUEUE) { e.queue.push(type); return true }
  return false
}

/** Comme dans l'original, rien n'est remboursé : la dépense est continue. */
export function cancelTraining(world: World, id: number, index: number) {
  const e = world.get(id); if (!e) return
  e.queue.splice(index, 1); if (index === 0) e.trained = 0
}
