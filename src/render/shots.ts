// Projectiles en vol.
import { Sprite } from 'pixi.js'
import type { Sim } from '../sim/sim.ts'
import type { Particles } from './particles.ts'
import { fxTextures, T } from './textures.ts'
import { ME } from './side.ts'

export class ShotViews {
  private shots = new Map<object, Sprite>()
  private particles: Particles
  private frame = 0
  sim!: Sim

  constructor(particles: Particles) { this.particles = particles }

  clear() { this.shots.clear() }

  render(alpha: number) {
    this.frame++
    const live = new Set<object>(this.sim.shots)
    for (const [k, s] of this.shots) if (!live.has(k)) { s.destroy(); this.shots.delete(k) }
    for (const m of this.sim.shots) {
      let s = this.shots.get(m)
      if (!s) { s = new Sprite(fxTextures().glow); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = m.missile === 'shell' ? 0xffe0a0 : 0xffa04a; this.particles.sky.addChild(s); this.shots.set(m, s) }
      const x = m.px + (m.x - m.px) * alpha, y = m.py + (m.y - m.py) * alpha, k = m.t / m.dur
      const arc = m.missile === 'grenade' ? Math.sin(k * Math.PI) * 1.2 : m.src.type === 'cannon' ? Math.sin(k * Math.PI) * m.dur * 0.05 : 0
      s.visible = !!this.sim.players[ME].visible[(y | 0) * this.sim.w + (x | 0)]
      s.position.set(x * T, (y - arc) * T); s.rotation = Math.atan2(m.ey - m.sy, m.ex - m.sx); s.scale.set(0.24, 0.09)
      if (s.visible && this.frame % 2 === 0 && m.missile !== 'shell') this.particles.emit('smoke', x, y - arc, { life: 0.55, size: 0.32, tint: 0xd8d2c8, a: 0.4, grow: 1.3 })
    }
  }
}
