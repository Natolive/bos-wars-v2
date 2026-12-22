// Ordres donnés aux unités et files de production.
import { canHit } from './combat.ts'
import { clearPath } from './movement.ts'
import { type Ent, isStatic, type Order } from './types.ts'
import type { World } from './world.ts'

export function issueOrder(world: World, ids: Iterable<number>, o: Order, queued = false) {
  const es = [...ids].map(i => world.get(i)).filter((e): e is Ent => !!e && !isStatic(e.def))
  // Formation : on répartit les arrivées en spirale autour du point visé.
  const spots = o.t === 'move' || o.t === 'amove' ? formation(world, o.x, o.y, es) : []
  es.forEach((e, i) => {
    if ((o.t === 'build' && e.type !== 'engineer') || (o.t === 'repair' && e.type !== 'engineer')) return
    if (o.t === 'harvest' && !e.def.worker) return
    if (o.t === 'attack') { const g = world.get(o.id); if (!g || !canHit(e.def, g)) return }
    const mine = spots.length ? { ...o, x: spots[i][0], y: spots[i][1] } as Order : { ...o }
    if (!queued) { e.orders = []; e.phase = e.phase >= 0 ? e.phase : -1 }
    e.orders.push(mine); e.auto = 0; e.stuck = 0; if (!queued) clearPath(e)
  })
}

function formation(world: World, x: number, y: number, es: Ent[]): [number, number][] {
  const gap = Math.max(...es.map(e => e.def.radius), 0.3) * 2.2
  const ground = es.some(e => e.def.kind !== 'air')
  const out: [number, number][] = []
  for (let k = 0; out.length < es.length && k < es.length * 8 + 40; k++) {
    const r = gap * Math.sqrt(k) * 0.9, a = k * 2.39996
    const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r
    if (sx < 0 || sy < 0 || sx >= world.w || sy >= world.h) continue
    if (ground && k && world.blocked(sx | 0, sy | 0)) continue
    out.push([sx, sy])
  }
  while (out.length < es.length) out.push([x, y])
  return out
}

export function stopUnits(world: World, ids: Iterable<number>) {
  for (const i of ids) { const e = world.get(i); if (e) { e.orders = []; e.auto = 0; clearPath(e) } }
}

export function queueTraining(world: World, id: number, type: string) {
  const e = world.get(id)
  if (e && e.progress < 0 && e.def.trains.includes(type) && e.queue.length < 8) { e.queue.push(type); return true }
  return false
}

/** Comme dans l'original, rien n'est remboursé : la dépense est continue. */
export function cancelTraining(world: World, id: number, index: number) {
  const e = world.get(id); if (!e) return
  e.queue.splice(index, 1); if (index === 0) e.trained = 0
}
