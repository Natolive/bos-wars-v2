// Itinéraires et cibles des unités sélectionnées.
import type { Graphics } from 'pixi.js'
import { DEFS } from '../data/units.ts'
import type { Sim } from '../sim/sim.ts'
import type { Ent, Order } from '../sim/types.ts'
import { isKnown } from '../sim/vision.ts'
import type { Camera } from './camera.ts'
import { ME } from './side.ts'
import { T } from './textures.ts'

/** Bleu : déplacement ; rouge : attaque ; jaune : récolte ; vert : construction. */
export const ORDER_COLOR: Record<Order['t'], number> = { move: 0x7fe3ff, amove: 0xff5436, attack: 0xff5436, harvest: 0xffc24a, build: 0x5be38a, repair: 0x5be38a }

/** `sinceOrder` : secondes depuis le dernier ordre ; le tracé brille puis s'estompe. */
export function drawRoutes(o: Graphics, sim: Sim, selection: Set<number>, camera: Camera, alpha: number, time: number, sinceOrder: number) {
  const z = 1 / camera.zoom, us = [...selection].map(i => sim.ents.get(i)).filter((e): e is Ent => !!e && e.owner === ME && e.orders.length > 0)
  if (!us.length) return
  const hot = Math.max(0, 1 - sinceOrder / 1.6), dashed = us.length <= 16
  const a = (0.3 + hot * 0.65) * (us.length > 16 ? 0.6 : 1), width = (1.6 + hot * 1.4) * z
  const targets = new Map<Ent, number>()
  for (const e of us) {
    let x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha
    e.orders.forEach((q, n) => {
      const color = ORDER_COLOR[q.t], g = 'id' in q ? sim.get(q.id) : undefined
      let gx: number, gy: number
      if (q.t === 'move' || q.t === 'amove') { gx = q.x; gy = q.y }
      else if (q.t === 'build') { gx = q.tx + DEFS[q.type].size[0] / 2; gy = q.ty + DEFS[q.type].size[1] / 2 }
      else if (g) { gx = g.x; gy = g.y; targets.set(g, color) }
      else return
      const pts = [x, y, ...(n ? [] : e.path), gx, gy] // le vrai chemin calculé, puis la destination
      let phase = dashed ? -((time * 1.6) % 0.7) : 0 // les tirets avancent vers la cible
      for (let i = 2; i < pts.length; i += 2) {
        const ax = pts[i - 2], ay = pts[i - 1], dx = pts[i] - ax, dy = pts[i + 1] - ay, d = Math.hypot(dx, dy)
        if (d < 0.01) continue
        if (!dashed) { o.moveTo(ax * T, ay * T).lineTo(pts[i] * T, pts[i + 1] * T); continue }
        let s = -phase - 0.7
        for (; s < d; s += 0.7) {
          const s0 = Math.max(0, s), s1 = Math.min(d, s + 0.42)
          if (s1 > s0) o.moveTo((ax + (dx / d) * s0) * T, (ay + (dy / d) * s0) * T).lineTo((ax + (dx / d) * s1) * T, (ay + (dy / d) * s1) * T)
        }
        phase = d - s // reporte le motif sur le segment suivant
      }
      o.stroke({ width, color, alpha: a, cap: 'round' })
      if (!g && q.t !== 'build') o.circle(gx * T, gy * T, (2 + hot * 2) * Math.max(z, 0.7)).fill({ color, alpha: Math.min(1, a + 0.2) })
      x = gx; y = gy
    })
  }
  // Cible : crochets qui se resserrent dessus au moment du clic.
  for (const [g, color] of targets) {
    if (!isKnown(sim, g, ME)) continue
    const b = g.def.kind === 'building' || g.owner < 0, m = 0.12 + hot * hot * 0.7
    const w = (b ? g.def.size[0] / 2 : g.def.radius + 0.1) + m, h = (b ? g.def.size[1] / 2 : g.def.radius + 0.1) + m, l = Math.min(0.5, w * 0.5)
    const cx = b ? g.x : g.px + (g.x - g.px) * alpha, cy = b ? g.y : g.py + (g.y - g.py) * alpha
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const X = cx + sx * w, Y = cy + sy * h
      o.moveTo((X - sx * l) * T, Y * T).lineTo(X * T, Y * T).lineTo(X * T, (Y - sy * l) * T)
    }
    o.stroke({ width: (2 + hot * 1.5) * z + 0.4, color, alpha: 0.55 + hot * 0.45 })
  }
}
