// Armement d'un bâtiment défensif : veille, recul de chaque canon, rotation, échauffement et rechargement.
import { Container, type Sprite, type Texture } from 'pixi.js'
import type { Art, Barrel } from '../art/buildings.ts'
import { PX } from '../art/canvas.ts'
import type { Ent } from '../sim/types.ts'
import type { Particles } from './particles.ts'
import { glow, K, sprite, T, texture } from './textures.ts'

interface Tube { sprite: Sprite; frames: Texture[]; heat: Sprite; art: Barrel; recoil: number }

export class GunMount {
  readonly root = new Container()
  private e: Ent
  private tubes: Tube[]
  private charge = glow(0xffb14a, 0.7)
  private next = 0
  private clock: number
  /** 0 : en action ; 1 : en veille, balaie l'horizon */
  private watch = 0
  private heat = 0
  private spin = 0
  private turns = 0
  private angle = 0

  constructor(e: Ent, art: Art) {
    this.e = e
    this.clock = e.id * 1.7
    this.root.y = -art.height * K
    this.tubes = art.barrels!.map(b => {
      const heat = glow(0xff5a1a, 0.5)
      heat.position.set((b.muzzle - 8) * K, b.y * K)
      return { sprite: sprite(b.frames[0]), frames: b.frames.map(f => texture(f)), heat, art: b, recoil: 0 }
    })
    this.root.addChild(...this.tubes.map(t => t.sprite), sprite(art.turret!), ...this.tubes.map(t => t.heat), this.charge)
    this.charge.position.set(8 * K, 0)
    this.charge.visible = false
  }

  /** Fait partir le canon suivant ; renvoie son décalage latéral, en cases. */
  fire(particles: Particles) {
    const t = this.tubes[this.next++ % this.tubes.length], { e } = this, heavy = e.type === 'cannon'
    t.recoil = 1
    this.heat = Math.min(1, this.heat + (heavy ? 1 : 0.06))
    // L'étui saute sur le côté ; la culasse du canon crache sa fumée vers l'arrière.
    const back = e.aim + Math.PI, x = e.x + Math.cos(back) * (heavy ? 0.9 : 0.1), y = e.y + this.root.y / T + Math.sin(back) * (heavy ? 0.9 : 0.1)
    if (heavy) for (let i = 0; i < 5; i++) particles.emit('smoke', x, y, { life: 1.2, size: 0.6, tint: 0xc9c2b6, a: 0.45, vx: Math.cos(back) * (0.5 + Math.random()), vy: Math.sin(back) * (0.5 + Math.random()) - 0.3, grow: 1.1, drag: 1.5 })
    else {
      const out = e.aim + (t.art.y < 0 ? -1.9 : 1.9) + Math.random() * 0.5, v = 1.6 + Math.random()
      particles.emit('glow', x + Math.cos(out) * 0.3, y + Math.sin(out) * 0.3, { life: 0.5, size: 0.13, stretch: 1.8, tint: 0xf0bd55, vx: Math.cos(out) * v, vy: Math.sin(out) * v, drag: 3, spin: 14 })
    }
    return t.art.y / PX
  }

  update(dt: number, particles: Particles) {
    const { e } = this, busy = e.phase >= 0 || !!e.auto, heavy = e.type === 'cannon'
    this.clock += dt
    this.watch = Math.max(0, Math.min(1, this.watch + dt * (busy ? -6 : 0.4)))
    this.angle = this.root.rotation = e.aim + Math.sin(this.clock * 0.45) * 0.7 * this.watch
    this.heat *= Math.exp(-dt * 0.7)
    // Les rotatifs s'emballent au tir, puis ralentissent.
    this.spin += ((busy ? 34 : 0) - this.spin) * Math.min(1, dt * (busy ? 6 : 1.3))
    this.turns += this.spin * dt
    for (const t of this.tubes) {
      t.recoil *= Math.exp(-dt * (heavy ? 2.6 : 20))
      t.sprite.x = -t.recoil * (heavy ? 13 : 2.6)
      t.heat.x = (t.art.muzzle - 8) * K + t.sprite.x
      t.heat.alpha = this.heat * 0.7
      if (t.frames.length > 1) t.sprite.texture = t.frames[Math.floor(this.turns) % t.frames.length]
      if (this.heat > 0.35 && Math.random() < dt * 5 * this.heat) {
        const m = t.art.muzzle / PX, s = t.art.y / PX, c = Math.cos(this.angle), q = Math.sin(this.angle)
        particles.emit('smoke', e.x + c * m - q * s, e.y + this.root.y / T + q * m + c * s, { life: 1.1, size: 0.35, tint: 0xd8d4cc, a: 0.3, vx: 0.15, vy: -0.6, grow: 1.2 })
      }
    }
    // Le canon recharge : son voyant bat de plus en plus vite jusqu'au coup suivant.
    this.charge.visible = heavy && e.phase > 5
    if (this.charge.visible) { const k = e.phase / e.def.period; this.charge.alpha = (0.25 + 0.75 * k) * (0.5 + 0.5 * Math.sin(k * k * 60)) }
  }
}
