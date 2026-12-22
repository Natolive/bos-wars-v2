// Économie en flux : production, consommation et avancement des chantiers.
import { type Def, DEFS } from '../data/units.ts'
import { issueOrder } from './orders.ts'
import { type Ent, HZ } from './types.ts'
import type { World } from './world.ts'
import { hypot } from '../util/math.ts'

/** Débit demandé pour un coût donné (CalculateRequestedAmount de player.cpp) */
export function requested(rate: readonly number[], cost: readonly number[]): [number, number] {
  let r: [number, number]
  if (!cost[0]) r = [0, rate[1]]
  else if (!cost[1]) r = [rate[0], 0]
  else {
    const f = (cost[0] * rate[1]) / (cost[1] * rate[0])
    r = f > 1 ? [rate[0], Math.round(rate[1] / f)] : [Math.round(rate[0] * f), rate[1]]
  }
  return [Math.min(r[0], cost[0]), Math.min(r[1], cost[1])]
}

/** Répartition des débits, d'après CalculateCosts (player.cpp). */
export function updateEconomy(world: World) {
  world.players.forEach((p, pi) => {
    const users = world.owned(pi).filter(e => e.want)
    const want: [number, number] = [0, 0], unique = [0, 0]
    for (const e of users) {
      const w = e.want!
      want[0] += w[0]; want[1] += w[1]
      if (!w[1]) unique[0] += w[0]
      if (!w[0]) unique[1] += w[1]
    }
    const avail = [0, 1].map(r => p.prod[r] + Math.min(p.stored[r], 50))
    const eff = [0, 1].map(r => want[r] ? Math.min(1, avail[r] / want[r]) : 1)
    const be = Math.min(eff[0], eff[1])
    const ue = [0, 1].map(r => unique[r] ? Math.min(1, (avail[r] - want[r] * be) / unique[r] + be) : 1)
    const used: [number, number] = [0, 0]
    for (const e of users) {
      const w = e.want!, k = !w[1] ? ue[0] : !w[0] ? ue[1] : be
      e.got = [w[0] * k, w[1] * k]; used[0] += e.got[0]; used[1] += e.got[1]
      spend(world, e)
    }
    for (const r of [0, 1] as const) {
      const d = p.prod[r] - used[r]
      // Un stock initial au-dessus de la capacité n'est pas perdu, il cesse juste de croître.
      p.stored[r] = d > 0 ? Math.max(p.stored[r], Math.min(p.cap[r], p.stored[r] + d)) : Math.max(0, p.stored[r] + d)
      p.total[r] += p.prod[r] / HZ
    }
    p.want = want; p.used = used
  })
}

function spend(world: World, e: Ent) {
  if (e.def.kind === 'building') { // entraînement
    const type = e.queue[0], d = DEFS[type]
    e.trained += e.got[0] || e.got[1]
    if (e.trained < (d.cost[0] || d.cost[1]) * HZ) return
    e.trained = 0; e.queue.shift()
    const [x, y] = findExit(world, e, d)
    const u = world.spawn(type, e.owner, 0, 0)
    u.x = u.px = x; u.y = u.py = y
    world.players[e.owner].made++
    world.events.push({ t: 'ready', e: u })
    if (e.rally) {
      const at = world.occ[world.cell(e.rally.x, e.rally.y)], g = world.get(at)
      if (g && g.owner < 0 && u.def.worker) issueOrder(world, [u.id], { t: 'harvest', id: at })
      else issueOrder(world, [u.id], { t: 'move', ...e.rally })
    }
    return
  }
  const g = world.get(e.work); if (!g) return // chantier ou réparation
  const total = (g.def.cost[0] || g.def.cost[1]) * HZ, paid = e.got[0] || e.got[1]
  if (g.progress >= 0) {
    const hurt = Math.max(0, (g.progress / total) * g.def.hp - g.hp)
    g.progress = Math.min(total, g.progress + paid)
    g.hp = Math.max(g.hp, Math.min(g.def.hp, (g.progress / total) * g.def.hp - hurt))
    if (g.progress >= total) { g.progress = -1; world.players[g.owner].made++; world.events.push({ t: 'built', e: g }) }
  } else g.hp = Math.min(g.def.hp, g.hp + (paid / total) * g.def.hp)
}

function findExit(world: World, e: Ent, d: Def): [number, number] {
  const [w, h] = e.def.size
  if (d.kind === 'air') return [e.x, e.y]
  const to = e.rally ?? { x: e.x, y: e.ty + h + 1 }
  let best: [number, number] = [e.x, e.ty + h + 0.5], bd = Infinity
  const outside = largestRegionAround(world, e)
  for (let r = 1; r < 8 && bd === Infinity; r++)
    for (let y = e.ty - r; y < e.ty + h + r; y++) for (let x = e.tx - r; x < e.tx + w + r; x++) {
      if (world.blocked(x, y)) continue
      if (world.region(x, y) !== outside) continue
      const dd = hypot(x + 0.5 - to.x, y + 0.5 - to.y) + world.buckets[y * world.w + x].length * 2
      if (dd < bd) { bd = dd; best = [x + 0.5, y + 0.5] }
    }
  return best
}

/** Parmi les zones qui bordent le bâtiment, la plus vaste : on n'enferme personne dans une niche. */
function largestRegionAround(world: World, e: Ent) {
  const [w, h] = e.def.size, near = new Set<number>()
  for (let r = 1; r < 8 && !near.size; r++)
    for (let y = e.ty - r; y < e.ty + h + r; y++) for (let x = e.tx - r; x < e.tx + w + r; x++) {
      const zone = world.region(x, y); if (zone) near.add(zone)
    }
  return [...near].sort((a, b) => world.regionSize(b) - world.regionSize(a))[0]
}
