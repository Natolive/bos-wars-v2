// Aides à l'écran : sélection, barres de vie, itinéraires, cadre et pose de bâtiment.
import { BitmapText, Container, Graphics, type Sprite } from 'pixi.js'
import { buildingArt } from '../art/buildings.ts'
import { DEFS } from '../data/units.ts'
import { overlapsPlan, type Plan, plannedBuilds } from '../sim/orders.ts'
import type { Sim } from '../sim/sim.ts'
import { HZ, type Ent } from '../sim/types.ts'
import type { Camera } from './camera.ts'
import type { EntityViews } from './entity-views.ts'
import { drawRoutes } from './routes.ts'
import { isFoe, ME } from './side.ts'
import { sprite, T } from './textures.ts'

export interface Ghost { type: string; tx: number; ty: number; ok: boolean }

export class Overlay {
  /** sous les unités, et par-dessus tout */
  readonly below = new Graphics()
  readonly above = new Graphics()
  /** pourcentages des chantiers et des productions */
  readonly labels = new Container()
  private texts: BitmapText[] = []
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
  private plans: Plan[] = []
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
    this.plans = plannedBuilds(this.sim, ME)
    this.drawPlanned()
    this.drawSelection(alpha)
    drawRoutes(this.above, this.sim, this.selection, this.camera, alpha, this.time, this.time - this.orderAt)
    this.drawHealthBars(alpha)
    this.drawProgress()
    this.drawPings(dt)
    this.drawBox()
    this.drawPlacement()
  }

  /** Emprise des bâtiments prévus par tous mes ingénieurs, sélectionnés ou non. */
  private drawPlanned() {
    for (const { type, tx, ty } of this.plans) {
      const [w, h] = DEFS[type].size
      this.above.rect(tx * T, ty * T, w * T, h * T).fill({ color: 0x7fe3ff, alpha: 0.12 }).stroke({ width: 1.5 / this.camera.zoom, color: 0x7fe3ff, alpha: 0.6 })
    }
  }

  private drawSelection(alpha: number) {
    const m = this.below, o = this.above, z = 1 / this.camera.zoom
    for (const id of this.selection) {
      const e = this.sim.ents.get(id); if (!e) continue
      const col = e.owner < 0 ? 0xffd27a : isFoe(e.owner) ? 0xff6a4a : e.owner !== ME ? 0x7dffa0 : 0x7fe3ff
      if (e.def.kind === 'building' || e.owner < 0) {
        const [w, h] = e.def.size, x = e.tx * T - 3, y = e.ty * T - 3, W = w * T + 6, H = h * T + 6, L = Math.min(14, W / 3)
        for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + W, y, -1, 1], [x, y + H, 1, -1], [x + W, y + H, -1, -1]]) o.moveTo(a + sx * L, b).lineTo(a, b).lineTo(a, b + sy * L)
        o.stroke({ width: 2.2 * z + 0.6, color: col })
        if (e.def.range) m.roundRect((e.tx - e.def.range) * T, (e.ty - e.def.range) * T, (w + e.def.range * 2) * T, (h + e.def.range * 2) * T, e.def.range * T).stroke({ width: 1.5 * z, color: col, alpha: 0.35 })
        if (e.rally && e.owner === ME) { o.moveTo(e.x * T, e.y * T).lineTo(e.rally.x * T, e.rally.y * T).stroke({ width: 1.5 * z, color: col, alpha: 0.5 }); o.circle(e.rally.x * T, e.rally.y * T, 5).stroke({ width: 2 * z, color: col }) }
      } else {
        const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha
        m.circle(x * T, y * T, (e.def.radius + 0.16) * T).fill({ color: col, alpha: 0.13 }).stroke({ width: 1.6 * z + 0.4, color: col, alpha: 0.95 })
      }
    }
  }

  private drawHealthBars(alpha: number) {
    const o = this.above
    for (const e of this.sim.ents.values()) { // barres de vie
      if (e.owner < 0 || e.progress >= 0 || (e.hp >= e.def.hp && !this.selection.has(e.id)) || !this.views.isVisible(e.id)) continue
      const b = e.def.kind === 'building', w = (b ? e.def.size[0] * 0.7 : e.def.radius * 2.1) * T, x = (b ? e.x : e.px + (e.x - e.px) * alpha) * T - w / 2, y = b ? e.ty * T - 7 : (e.py + (e.y - e.py) * alpha - e.def.radius - 0.32) * T
      const k = e.hp / e.def.hp
      o.rect(x - 1, y - 1, w + 2, 5).fill({ color: 0x05080c, alpha: 0.75 }); o.rect(x, y, w * k, 3).fill(k > 0.6 ? 0x5be38a : k > 0.3 ? 0xffc24a : 0xff5436)
    }
  }

  /** Jauge et pourcentage au pied des bâtiments en chantier (bleu) ou en production (ambre). */
  private drawProgress() {
    let used = 0
    for (const e of this.sim.ents.values()) {
      if (e.def.kind !== 'building' || !this.views.isVisible(e.id)) continue
      const site = e.progress >= 0
      if (site ? e.owner !== ME && !this.sim.isSeen(e, ME) : e.owner !== ME || !e.queue.length) continue
      const [energy, magma] = site ? e.def.cost : DEFS[e.queue[0]].cost
      this.drawGauge(e, Math.min(1, (site ? e.progress : e.trained) / ((energy || magma) * HZ)), site ? 0x7fe3ff : 0xffb14a, used++)
    }
    this.texts.forEach((t, i) => { t.visible = i < used })
  }

  private drawGauge(e: Ent, k: number, color: number, index: number) {
    const o = this.above, z = 1 / this.camera.zoom, [w, h] = e.def.size
    const W = Math.max(w * T * 0.62, 26), H = 5, x = e.x * T - W / 2, y = (e.ty + h) * T + 2
    o.roundRect(x - 1.5, y - 1.5, W + 3, H + 3, 3).fill({ color: 0x05080c, alpha: 0.82 })
    if (k > 0) o.roundRect(x, y, W * k, H, 2).fill(color)
    const shine = ((this.time * 0.8) % 1) * W * k // reflet qui court tant que la jauge vit
    if (k > 0.05) o.rect(x + Math.max(0, shine - 5), y, Math.min(5, W * k), H).fill({ color: 0xffffff, alpha: 0.35 })
    for (let i = 1; i < 10; i++) o.rect(x + (W * i) / 10 - 0.3, y, 0.6, H).fill({ color: 0x05080c, alpha: 0.6 })
    let text = this.texts[index]
    if (!text) {
      text = new BitmapText({ text: '', style: { fontFamily: 'Saira Variable, sans-serif', fontSize: 28, fontWeight: '600', fill: 0xffffff, stroke: { color: 0x05080c, width: 6 } } })
      text.anchor.set(0.5, 0)
      this.texts.push(text)
      this.labels.addChild(text)
    }
    text.text = `${Math.floor(k * 100)} %`
    text.scale.set(0.45 * z)
    text.position.set(e.x * T, y + H + 1)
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
        const x = g.tx + i, y = g.ty + j, ok = g.type === 'magmapump' ? g.ok : !this.sim.blocked(x, y) && !this.sim.hotAt(x, y) && !!this.sim.players[ME].explored[y * this.sim.w + x] && !overlapsPlan(this.plans, x, y, [1, 1])
        o.rect(x * T + 1, y * T + 1, T - 2, T - 2).fill({ color: ok ? 0x5be38a : 0xff5436, alpha: 0.3 })
      }
      const r = DEFS[g.type].range || (DEFS[g.type].sight > 10 ? DEFS[g.type].sight : 0)
      if (r) o.roundRect((g.tx - r) * T, (g.ty - r) * T, (w + r * 2) * T, (h + r * 2) * T, r * T) // la portée se compte depuis le bord
        .stroke({ width: 1.5 * z, color: 0x7fe3ff, alpha: 0.6 })
    }
    if ((g?.type ?? '') !== this.ghostType) { this.ghostSprite?.destroy(); this.ghostSprite = null; this.ghostType = g?.type ?? ''; if (g) { this.ghostSprite = sprite(buildingArt(g.type, 0).tex); this.ghostSprite.alpha = 0.72; this.ghostLayer.addChild(this.ghostSprite) } }
    if (g && this.ghostSprite) { const [w, h] = DEFS[g.type].size; this.ghostSprite.position.set((g.tx + w / 2) * T, (g.ty + h / 2) * T); this.ghostSprite.tint = g.ok ? 0xffffff : 0xff8a7a }
  }
}
