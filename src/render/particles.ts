// Particules : un seul mécanisme pour lueurs, fumées, étincelles, ondes et traces au sol.
import { Sprite, type Container } from 'pixi.js'
import { fxTextures, T, type FxTexture } from './textures.ts'

export interface ParticleOptions {
  /** durée en secondes */
  life: number
  /** taille en cases */
  size: number
  tint?: number
  add?: boolean
  vx?: number
  vy?: number
  grow?: number
  a?: number
  spin?: number
  drag?: number
  stretch?: number
  rot?: number
  layer?: Container
}

interface Particle { s: Sprite; life: number; max: number; vx: number; vy: number; grow: number; spin: number; a: number; drag: number }

export class Particles {
  /** couche au-dessus des unités (par défaut) et couche au sol */
  readonly sky: Container
  readonly ground: Container
  private live: Particle[] = []
  private pool: Sprite[] = []

  constructor(sky: Container, ground: Container) {
    this.sky = sky
    this.ground = ground
  }

  clear() {
    this.live = []
    this.pool = []
  }

  emit(kind: FxTexture, x: number, y: number, o: ParticleOptions) {
    if (this.live.length > 1400) return
    const s = this.pool.pop() ?? new Sprite(); s.texture = fxTextures()[kind]; s.anchor.set(0.5); s.position.set(x * T, y * T)
    s.scale.set((o.size * T) / s.texture.width); if (o.stretch) s.scale.x *= o.stretch
    s.tint = o.tint ?? 0xffffff; s.blendMode = o.add ? 'add' : 'normal'; s.alpha = o.a ?? 1; s.rotation = o.rot ?? Math.random() * 6.28
    ;(o.layer ?? this.sky).addChild(s)
    this.live.push({ s, life: o.life, max: o.life, vx: (o.vx ?? 0) * T, vy: (o.vy ?? 0) * T, grow: o.grow ?? 0, spin: o.spin ?? 0, a: o.a ?? 1, drag: o.drag ?? 0 })
  }

  sparks(x: number, y: number, n: number, v: number, tint: number, size = 0.16) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random()); this.emit('glow', x, y, { life: 0.25 + Math.random() * 0.4, size, tint, add: true, vx: Math.cos(a) * q, vy: Math.sin(a) * q, drag: 3, stretch: 3, rot: a }) }
  }

  update(dt: number) {
    let n = 0
    for (const f of this.live) {
      f.life -= dt
      if (f.life <= 0) { f.s.removeFromParent(); if (this.pool.length < 600) this.pool.push(f.s); else f.s.destroy(); continue }
      const k = f.life / f.max, d = Math.exp(-f.drag * dt); f.vx *= d; f.vy *= d
      f.s.x += f.vx * dt; f.s.y += f.vy * dt; f.s.rotation += f.spin * dt
      if (f.grow) { const g = 1 + f.grow * dt; f.s.scale.set(f.s.scale.x * g, f.s.scale.y * g) }
      f.s.alpha = f.a * (f.max > 10 ? Math.min(1, f.life / 6) : k)
      this.live[n++] = f
    }
    this.live.length = n
  }
}
