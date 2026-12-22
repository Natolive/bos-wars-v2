// Animations de travail : un chantier qui s'élève, une unité qui se monte à l'atelier.
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Art, BaySpot } from '../art/buildings.ts'
import { TEAM } from '../art/canvas.ts'
import { team } from './side.ts'
import { assembledArt, unitArt } from '../art/units.ts'
import { armArt, craneArt, CRANE_REACH, foundationArt, frameArt, loadArt } from '../art/worksite.ts'
import { DEFS } from '../data/units.ts'
import type { Ent } from '../sim/types.ts'
import type { Particles } from './particles.ts'
import { glow, K, sprite, T, texture } from './textures.ts'

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Montre le bas d'un dessin, sur une fraction `k` de sa hauteur. */
class Reveal {
  readonly sprite = new Sprite()
  private full: Texture
  private shown = 0

  constructor(art: HTMLCanvasElement, scale: number) {
    this.full = texture(art)
    this.sprite.anchor.set(0.5, 1)
    this.sprite.scale.set(scale)
    this.sprite.y = (this.full.height * scale) / 2
    this.sprite.visible = false
  }

  /** Renvoie la hauteur du front, relative au centre du dessin. */
  set(k: number) {
    const { full, sprite } = this, h = Math.round(full.height * k)
    sprite.visible = h > 0
    if (h > 0 && h !== this.shown) {
      this.shown = h
      this.release()
      sprite.texture = new Texture({ source: full.source, frame: new Rectangle(0, full.height - h, full.width, h) })
    }
    return sprite.y - h * sprite.scale.y
  }

  /** Libère le recadrage, pas le dessin partagé. */
  release() {
    const old = this.sprite.texture
    this.sprite.texture = Texture.EMPTY
    if (old !== Texture.EMPTY) old.destroy(false)
  }
}

/** Le travail avance-t-il ? Tolère les cycles sans progrès entre deux images. */
class Activity {
  private last = -1
  private idle = 1
  update(value: number, dt: number) {
    this.idle = value === this.last ? this.idle + dt : 0
    this.last = value
    return this.idle < 0.25
  }
}

/** Chantier : dalle, puis charpente, puis murs et toit, sous une grue. */
export class Worksite {
  readonly root = new Container()
  private frame: Reveal
  private walls: Reveal
  private weld = glow(0x9fe8ff, 1)
  private crane: { jib: Container; load: Sprite } | null = null
  private activity = new Activity()
  private clock = 0
  private e: Ent

  constructor(e: Ent, art: Art) {
    this.e = e
    this.clock = e.id * 1.3 // les grues voisines ne bougent pas en cadence
    const slab = sprite(foundationArt(e.type)), [w, h] = e.def.size
    this.frame = new Reveal(frameArt(e.type, art.height), K)
    this.walls = new Reveal(art.tex, K)
    this.root.addChild(slab, this.frame.sprite, this.walls.sprite, this.weld)
    if (w >= 4) {
      const jib = new Container(), load = sprite(loadArt()), k = K * (w / 5)
      jib.addChild(sprite(craneArt(), k), load)
      jib.position.set((-w * T) / 2 + 10, (-h * T) / 2 + 4)
      this.crane = { jib, load }
      this.root.addChild(jib)
    }
  }

  update(k: number, dt: number, particles: Particles) {
    const { e, weld } = this, [w, h] = e.def.size, active = this.activity.update(k, dt)
    if (active) this.clock += dt
    // La marge transparente autour du dessin ne compte pas dans la montée.
    const margin = 1 / (h + 2), rise = (p: number) => (p <= 0 ? 0 : margin + p * (1 - margin))
    this.frame.set(rise(clamp((k - 0.04) / 0.4)))
    const walls = clamp((k - 0.25) / 0.75), front = this.walls.set(rise(walls))
    const line = walls > 0 ? front : this.frame.sprite.y - this.frame.sprite.height

    weld.visible = active && k > 0.04
    weld.position.set(Math.sin(this.clock * 1.7) * w * T * 0.4, line)
    weld.scale.set((0.5 + Math.random() * 0.5) * K * 1.6)
    weld.alpha = 0.6 + Math.random() * 0.4
    if (this.crane) {
      const { jib, load } = this.crane
      jib.rotation = 0.75 + Math.sin(this.clock * 0.5) * 0.65
      load.x = CRANE_REACH * K * (w / 5) * (0.6 + 0.3 * Math.sin(this.clock * 0.83))
      load.rotation = -jib.rotation + Math.sin(this.clock * 1.4) * 0.12
    }
    if (!active) return
    const wx = e.x + weld.x / T, wy = e.y + weld.y / T
    if (weld.visible && Math.random() < dt * 14) particles.sparks(wx, wy, 3, 2.4, 0xbfefff, 0.11)
    if (k < 0.3 && Math.random() < dt * 7) particles.emit('smoke', e.tx + Math.random() * w, e.ty + h * (0.5 + Math.random() * 0.5), { life: 1.3, size: 1.1, tint: 0xa08c6c, a: 0.35, vx: Math.random() - 0.5, vy: -0.4, grow: 0.9 })
  }

  destroy() {
    this.frame.release()
    this.walls.release()
    this.root.destroy({ children: true })
  }
}

/** Atelier : l'unité en production s'assemble à la vue de tous. */
export class Workshop {
  readonly root = new Container()
  private spot: BaySpot
  private e: Ent
  private type = ''
  private unit: { ghost: Sprite; built: Reveal } | null = null
  private holder = new Container()
  private ring = new Graphics()
  private scan = glow(0xffffff, 1)
  private arms: Sprite[] = []
  private activity = new Activity()
  private clock = 0
  private trained = 0

  constructor(e: Ent, art: Art, spot: BaySpot) {
    this.e = e
    this.spot = spot
    this.root.position.set(spot.x * K - (art.w * T) / 2, spot.y * K - (art.h * T) / 2)
    this.root.addChild(this.ring, this.holder, this.scan)
    if (spot.arms) for (const [x, y] of [[-1, -0.6], [1, 0.6]]) {
      const arm = sprite(armArt(Math.round(spot.r * 0.95)))
      arm.position.set(x * spot.r * K, y * spot.r * K)
      this.arms.push(arm)
      this.root.addChild(arm)
    }
  }

  update(dt: number, particles: Particles) {
    const { e, spot, scan, ring } = this, type = e.queue[0] ?? '', r = spot.r * K
    const x = e.x + this.root.x / T, y = e.y + this.root.y / T
    // L'avancement retombe à zéro quand l'unité sort.
    if (this.type && e.trained < this.trained) particles.emit('ring', x, y, { life: 0.5, size: spot.r / 60, tint: 0xffe2a0, add: true, grow: 3 })
    this.trained = e.trained
    if (type !== this.type) this.setUnit(type)
    const [energy, magma] = type ? DEFS[type].cost : [1, 0], k = type ? clamp(e.trained / ((energy || magma) * 30)) : 0
    const active = this.activity.update(e.trained, dt) && !!type
    if (active) this.clock += dt

    ring.clear()
    scan.visible = active
    this.arms.forEach((arm, i) => { // au repos, repliés le long de la plateforme
      const toward = Math.atan2(-arm.y, -arm.x), goal = active ? toward + Math.sin(this.clock * (2.3 + i * 0.7) + i * 2) * 0.55 : toward + 1.25
      arm.rotation += (goal - arm.rotation) * Math.min(1, dt * 6)
    })
    if (!type || !this.unit) return
    const front = this.unit.built.set(k), color = parseInt(TEAM[team(e.owner)].slice(1), 16)
    this.unit.ghost.alpha = 0.26 + Math.sin(this.clock * 5) * 0.07
    ring.circle(0, 0, r).stroke({ width: 3, color: 0x05080c, alpha: 0.55 })
    if (k > 0) ring.moveTo(0, -r).arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).stroke({ width: 2.2, color, cap: 'round' })
    scan.position.set(Math.sin(this.clock * 6) * r * 0.5, front)
    scan.tint = color
    scan.scale.set(r * 0.024, 0.035)
    if (active && spot.arms && Math.random() < dt * 9) particles.sparks(x + scan.x / T, y + front / T, 3, 2, 0xffd08a, 0.1)
  }

  private setUnit(type: string) {
    this.unit?.built.release()
    this.holder.removeChildren().forEach(c => c.destroy())
    this.type = type
    this.unit = null
    if (!type) return
    // Taille réelle, réduite seulement si la plateforme est trop petite.
    const art = assembledArt(type, team(this.e.owner)), scale = Math.min(K * unitArt(type, team(this.e.owner)).scale, (this.spot.r * 2.5 * K) / art.width)
    const ghost = sprite(art, scale), built = new Reveal(art, scale)
    ghost.tint = 0x58c8ff
    ghost.blendMode = 'add'
    this.holder.addChild(ghost, built.sprite)
    this.unit = { ghost, built }
  }

  destroy() {
    this.unit?.built.release()
    this.root.destroy({ children: true })
  }
}
