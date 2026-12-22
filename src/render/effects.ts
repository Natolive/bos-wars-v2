// Traduit les événements de la simulation en effets visuels.
import { PX } from '../art/canvas.ts'
import { unitArt } from '../art/units.ts'
import type { Sim } from '../sim/sim.ts'
import type { Ev } from '../sim/types.ts'
import { isKnown } from '../sim/vision.ts'
import type { Camera } from './camera.ts'
import type { EntityViews } from './entity-views.ts'
import type { Particles } from './particles.ts'

export class Effects {
  private particles: Particles
  private camera: Camera
  private views: EntityViews
  sim!: Sim

  constructor(particles: Particles, camera: Camera, views: EntityViews) {
    this.particles = particles
    this.camera = camera
    this.views = views
  }

  explode(x: number, y: number, k: number) {
    const p = this.particles
    p.emit('glow', x, y, { life: 0.22, size: 5.5 * k, tint: 0xfff0c8, add: true })
    p.emit('glow', x, y, { life: 0.6, size: 3.4 * k, tint: 0xff7a24, add: true, grow: 0.7 })
    p.emit('ring', x, y, { life: 0.38, size: 0.7 * k, tint: 0xffc890, add: true, grow: 9, a: 0.6 })
    for (let i = 0; i < 5 + k * 6; i++) {
      const a = Math.random() * 6.28, q = Math.random() * 1.8 * k
      p.emit('smoke', x + Math.cos(a) * 0.2 * k, y + Math.sin(a) * 0.2 * k, { life: 0.3 + Math.random() * 0.4, size: (0.7 + Math.random() * 0.6) * k, tint: [0xffb04a, 0xff7a24, 0xffdf90][i % 3], add: true, vx: Math.cos(a) * q, vy: Math.sin(a) * q, grow: 0.8, drag: 2.5 })
      p.emit('smoke', x, y, { life: 1 + Math.random() * 1.5, size: (0.9 + Math.random() * 0.8) * k, tint: 0x2c2826, a: 0.55, vx: Math.cos(a) * q * 0.6 + 0.2, vy: Math.sin(a) * q * 0.6 - 0.5, grow: 0.8, drag: 1.2, spin: 0.5 })
    }
    p.sparks(x, y, 6 + k * 8, 5 * k, 0xffc46a)
    p.emit('scorch', x, y, { life: 40, size: 2.4 * k, layer: p.ground, a: 0.85 })
    this.camera.shakeFrom(x, y, k * 3.2)
  }

  play(ev: Ev) {
    const seen = (x: number, y: number) => !!this.sim.players[0].visible[(y | 0) * this.sim.w + (x | 0)]
    if (ev.t === 'fire') {
      const e = ev.e; if (!seen(e.x, e.y)) return
      const a = Math.atan2(ev.y - e.y, ev.x - e.x)
      const m = e.def.kind === 'building' ? (e.type === 'cannon' ? 1.9 : 1) : unitArt(e.type, e.owner).muzzle * unitArt(e.type, e.owner).scale / PX
      const h = e.def.kind === 'building' ? 0.3 : 0, side = e.type === 'biggunturret' ? (Math.random() < 0.5 ? -0.42 : 0.42) : 0 // ses canons sont sur les flancs
      const x = e.x + Math.cos(a) * m - Math.sin(a) * side, y = e.y - h + Math.sin(a) * m + Math.cos(a) * side
      this.views.recoil(e.id)
      if (ev.missile === 'bomb') return
      const big = ev.missile === 'shell'
      this.particles.emit('glow', x, y, { life: 0.09, size: big ? 2.6 : 0.9, tint: 0xffd890, add: true })
      if (ev.missile === 'bullet') {
        const tx = ev.x + (Math.random() - 0.5) * 0.4, ty = ev.y + (Math.random() - 0.5) * 0.4, l = Math.hypot(tx - x, ty - y)
        this.particles.emit('glow', (x + tx) / 2, (y + ty) / 2, { life: 0.08, size: 0.13, stretch: l / 0.13, rot: Math.atan2(ty - y, tx - x), tint: e.owner ? 0xffa27a : 0xa8e4ff, add: true })
        this.particles.sparks(tx, ty, 2, 2.5, 0xffd9a0, 0.1)
      } else this.particles.emit('smoke', x, y, { life: 0.8, size: big ? 1.1 : 0.7, tint: 0xb9b2a8, a: 0.4, vx: Math.cos(a), vy: Math.sin(a), grow: 1.2, drag: 2 })
    } else if (ev.t === 'impact') { if (seen(ev.x, ev.y)) this.explode(ev.x, ev.y, ev.missile === 'bomb' ? 1.5 : ev.missile === 'shell' ? 0.85 : 0.6) }
    else if (ev.t === 'die') {
      const e = ev.e; if (!isKnown(this.sim, e, 0) || (e.owner && !seen(e.x, e.y))) return
      if (e.owner < 0) { for (let i = 0; i < 7; i++) this.particles.emit('smoke', e.x, e.y, { life: 0.8, size: 0.7, tint: e.type === 'tree' ? 0x7d9a4a : 0x8d7d70, a: 0.5, vx: Math.random() - 0.5, vy: Math.random() - 0.5, grow: 0.7 }); return }
      if (e.def.kind === 'infantry') { this.particles.emit('scorch', e.x, e.y, { life: 18, size: 0.9, layer: this.particles.ground, tint: 0x9a3a2c, a: 0.7 }); this.particles.sparks(e.x, e.y, 5, 2, 0xff8a5a, 0.12) }
      else if (e.def.kind === 'building') {
        const [w, h] = e.def.size, sim = this.sim; this.explode(e.x, e.y, Math.min(3.2, 0.7 + w * 0.4))
        for (let i = 0; i < w * 2; i++) setTimeout(() => { if (this.sim === sim) this.explode(e.tx + Math.random() * w, e.ty + Math.random() * h, 0.6 + Math.random() * 0.7) }, 60 + Math.random() * 700)
      } else this.explode(e.x, e.y, 1.15)
    } else if (ev.t === 'heal') this.particles.emit('glow', ev.e.x, ev.e.y, { life: 0.5, size: 0.5, tint: 0x6dffa5, add: true, vy: -0.8 })
    else if (ev.t === 'built' && ev.e.owner === 0) this.particles.emit('ring', ev.e.x, ev.e.y, { life: 0.7, size: ev.e.def.size[0] * 0.7, tint: 0x7fe0ff, add: true, grow: 1.6 })
  }
}
