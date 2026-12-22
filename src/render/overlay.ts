// Aides à l'écran : sélection, barres de vie, itinéraires, cadre et pose de bâtiment.
import { Graphics, type Container, type Sprite } from 'pixi.js'
import { buildingArt } from '../art/buildings.ts'
import { DEFS } from '../data/units.ts'
import type { Sim } from '../sim/sim.ts'
import type { Camera } from './camera.ts'
import type { EntityViews } from './entity-views.ts'
import { drawRoutes } from './routes.ts'
import { sprite, T } from './textures.ts'

export interface Ghost { type: string; tx: number; ty: number; ok: boolean }

export class Overlay {
  /** sous les unités, et par-dessus tout */
  readonly below = new Graphics()
  readonly above = new Graphics()
  selection = new Set<number>()
  /** cadre de sélection, en pixels d'écran */
  box: [x0: number, y0: number, x1: number, y1: number] | null = null
  /** bâtiment en cours de placement */
  ghost: Ghost | null = null
  private pings: { x: number; y: number; t: number; color: number }[] = []
  private ghostSprite: Sprite | null = null
  private ghostType = ''
  private ghostLayer: Container
  private views: EntityViews
  private camera: Camera
  private sim!: Sim
  private time = 0
  private orderAt = -9

  constructor(camera: Camera, views: EntityViews, ghostLayer: Container) {
    this.camera = camera
    this.views = views
    this.ghostLayer = ghostLayer
  }

  load(sim: Sim) {
    this.sim = sim
    this.selection.clear()
    this.pings = []
    this.box = this.ghost = this.ghostSprite = null
    this.ghostType = ''
  }

  ping(x: number, y: number, color: number) { this.pings.push({ x, y, t: 0, color }) }

  /** Un ordre vient d'être donné : les itinéraires brillent. */
  flashOrders() { this.orderAt = this.time }

  render(alpha: number, dt: number) {
    this.time += dt
    this.below.clear()
    this.above.clear()
    this.drawSelection(alpha)
    drawRoutes(this.above, this.sim, this.selection, this.camera, alpha, this.time, this.time - this.orderAt)
    this.drawHealthBars(alpha)
    this.drawPings(dt)
    this.drawBox()
    this.drawPlacement()
  }

  private drawSelection(alpha: number) {
    const m = this.below, o = this.above, z = 1 / this.camera.zoom
    for (const id of this.selection) {
      const e = this.sim.ents.get(id); if (!e) continue
      const col = e.owner < 0 ? 0xffd27a : e.owner ? 0xff6a4a : 0x7fe3ff
      if (e.def.kind === 'building' || e.owner < 0) {
        const [w, h] = e.def.size, x = e.tx * T - 3, y = e.ty * T - 3, W = w * T + 6, H = h * T + 6, L = Math.min(14, W / 3)
        for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + W, y, -1, 1], [x, y + H, 1, -1], [x + W, y + H, -1, -1]]) o.moveTo(a + sx * L, b).lineTo(a, b).lineTo(a, b + sy * L)
        o.stroke({ width: 2.2 * z + 0.6, color: col })
        if (e.def.range > 8) m.circle(e.x * T, e.y * T, e.def.range * T).stroke({ width: 1.5 * z, color: col, alpha: 0.35 })
        if (e.rally && !e.owner) { o.moveTo(e.x * T, e.y * T).lineTo(e.rally.x * T, e.rally.y * T).stroke({ width: 1.5 * z, color: col, alpha: 0.5 }); o.circle(e.rally.x * T, e.rally.y * T, 5).stroke({ width: 2 * z, color: col }) }
      } else {
        const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha
        m.circle(x * T, y * T, (e.def.radius + 0.16) * T).fill({ color: col, alpha: 0.13 }).stroke({ width: 1.6 * z + 0.4, color: col, alpha: 0.95 })
        for (const q of e.orders) if (!e.owner && (q.t === 'build')) { const [w, h] = DEFS[q.type].size; m.rect(q.tx * T, q.ty * T, w * T, h * T).fill({ color: col, alpha: 0.12 }).stroke({ width: 1.5 * z, color: col, alpha: 0.6 }) }
      }
    }
  }

  private drawHealthBars(alpha: number) {
    const o = this.above
    for (const e of this.sim.ents.values()) { // barres de vie
      if (e.owner < 0 || (e.hp >= e.def.hp && !this.selection.has(e.id)) || !this.views.isVisible(e.id)) continue
      const b = e.def.kind === 'building', w = (b ? e.def.size[0] * 0.7 : e.def.radius * 2.1) * T, x = (b ? e.x : e.px + (e.x - e.px) * alpha) * T - w / 2, y = b ? e.ty * T - 7 : (e.py + (e.y - e.py) * alpha - e.def.radius - 0.32) * T
      const k = e.progress >= 0 ? e.progress / ((e.def.cost[0] || e.def.cost[1]) * 30) : e.hp / e.def.hp
      o.rect(x - 1, y - 1, w + 2, 5).fill({ color: 0x05080c, alpha: 0.75 }); o.rect(x, y, w * k, 3).fill(e.progress >= 0 ? 0x7fe3ff : k > 0.6 ? 0x5be38a : k > 0.3 ? 0xffc24a : 0xff5436)
    }
  }

  private drawPings(dt: number) {
    const m = this.below, z = 1 / this.camera.zoom
    this.pings = this.pings.filter(p => { p.t += dt * 2.2; if (p.t > 1) return false; m.circle(p.x * T, p.y * T, (1 - p.t) * 16 + 3).stroke({ width: 2.2 * z + 0.5, color: p.color, alpha: 1 - p.t * 0.6 }); return true })
  }

  private drawBox() {
    if (this.box) {
      const a = this.camera.toWorld(this.box[0], this.box[1]), b = this.camera.toWorld(this.box[2], this.box[3])
      this.above.rect(Math.min(a.x, b.x) * T, Math.min(a.y, b.y) * T, Math.abs(a.x - b.x) * T, Math.abs(a.y - b.y) * T).fill({ color: 0x7fe3ff, alpha: 0.1 }).stroke({ width: 1.5 / this.camera.zoom, color: 0x7fe3ff })
    }
  }

  private drawPlacement() {
    const g = this.ghost
    if (g) {
      const o = this.above, z = 1 / this.camera.zoom
      const [w, h] = DEFS[g.type].size
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = g.tx + i, y = g.ty + j, ok = g.type === 'magmapump' ? g.ok : !this.sim.blocked(x, y) && !this.sim.hotAt(x, y) && !!this.sim.players[0].explored[y * this.sim.w + x]
        o.rect(x * T + 1, y * T + 1, T - 2, T - 2).fill({ color: ok ? 0x5be38a : 0xff5436, alpha: 0.3 })
      }
      const r = DEFS[g.type].range || (DEFS[g.type].sight > 10 ? DEFS[g.type].sight : 0)
      if (r) o.circle((g.tx + w / 2) * T, (g.ty + h / 2) * T, r * T).stroke({ width: 1.5 * z, color: 0x7fe3ff, alpha: 0.6 })
    }
    if ((g?.type ?? '') !== this.ghostType) { this.ghostSprite?.destroy(); this.ghostSprite = null; this.ghostType = g?.type ?? ''; if (g) { this.ghostSprite = sprite(buildingArt(g.type, 0).tex); this.ghostSprite.alpha = 0.72; this.ghostLayer.addChild(this.ghostSprite) } }
    if (g && this.ghostSprite) { const [w, h] = DEFS[g.type].size; this.ghostSprite.position.set((g.tx + w / 2) * T, (g.ty + h / 2) * T); this.ghostSprite.tint = g.ok ? 0xffffff : 0xff8a7a }
  }
}
