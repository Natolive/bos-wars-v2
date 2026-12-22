// Un objet d'affichage par entité : création selon son type, puis animation à chaque image.
import { Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Biome } from '../art/biomes.ts'
import { buildingArt } from '../art/buildings.ts'
import { hotspotArt, rockArt, treeArt } from '../art/scenery.ts'
import { unitArt } from '../art/units.ts'
import type { Sim } from '../sim/sim.ts'
import { isHotspot, type Ent } from '../sim/types.ts'
import { isKnown } from '../sim/vision.ts'
import type { Camera } from './camera.ts'
import type { Particles } from './particles.ts'
import { glow, K, sprite, T, texture } from './textures.ts'

interface View {
  root: Container
  body: Sprite
  shadow?: Sprite
  turret?: Sprite
  /** partie déjà construite d'un chantier */
  reveal?: Sprite
  /** étapes de marche */
  frames?: Texture[]
  spins: [sprite: Sprite, speed: number][]
  pulses: [sprite: Sprite, speed: number][]
  recoil: number
  anim: number
}

export interface Layers { ground: Container; things: Container; sky: Container; fx: Container }

export class EntityViews {
  private layers: Layers
  private particles: Particles
  private views = new Map<number, View>()
  private sim!: Sim
  private biome!: Biome
  private time = 0
  /** vitesse de jeu, pour accorder la marche au déplacement */
  speed = 1

  constructor(layers: Layers, particles: Particles) {
    this.layers = layers
    this.particles = particles
  }

  load(sim: Sim, biome: Biome) {
    this.views.clear()
    this.sim = sim
    this.biome = biome
  }

  recoil(id: number) {
    const v = this.views.get(id)
    if (v) v.recoil = 1
  }

  isVisible(id: number) { return !!this.views.get(id)?.root.visible }

  render(camera: Camera, alpha: number, dt: number) {
    this.time += dt
    const hw = camera.width / 2 / (camera.zoom * T) + 5, hh = camera.height / 2 / (camera.zoom * T) + 5
    for (const [id, v] of this.views) if (!this.sim.ents.has(id)) { v.root.destroy({ children: true }); this.views.delete(id) }
    for (const e of this.sim.ents.values()) {
      let v = this.views.get(e.id)
      if (!v) this.views.set(e.id, (v = this.create(e)))
      const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha
      v.root.visible = Math.abs(x - camera.x) < hw && Math.abs(y - camera.y) < hh && isKnown(this.sim, e, 0)
      if (v.root.visible) this.animate(v, e, x, y, dt)
    }
  }

  private create(e: Ent): View {
    const root = new Container(), v: View = { root, body: null!, spins: [], pulses: [], recoil: 0, anim: 0 }
    const place = (c: Container) => { root.position.set(e.x * T, e.y * T); c.addChild(root) }
    if (e.owner < 0) {
      if (isHotspot(e.type)) {
        v.body = sprite(hotspotArt(e.type === 'weakhotspot')); root.addChild(v.body)
        const g = glow(e.type === 'weakhotspot' ? 0xd8581a : 0xff7a22, 0.9); root.addChild(g); v.pulses.push([g, 1.1]); place(this.layers.ground)
      } else {
        v.body = e.type === 'tree' ? sprite(treeArt(e.id % 6, this.biome.leaf)) : sprite(rockArt(e.id % 5, e.type === 'rocksfield'))
        v.body.rotation = e.type === 'tree' ? ((e.id % 7) - 3) * 0.05 : 0; v.body.scale.set(K * (e.type === 'tree' ? 0.86 + (e.id % 5) * 0.06 : 0.95))
        root.addChild(v.body); place(this.layers.things); root.zIndex = e.ty + e.def.size[1]
      }
      return v
    }
    if (e.def.kind === 'building') {
      const a = buildingArt(e.type, e.owner)
      v.body = sprite(a.tex); root.addChild(v.body)
      const at = (s: Sprite, x: number, y: number) => { s.position.set(x * K - (a.w * T) / 2, y * K - (a.h * T) / 2); root.addChild(s) }
      for (const p of a.parts) {
        const s = p.add ? glow(parseInt((p.tint ?? '#ffffff').slice(1), 16), p.scale ?? 1) : sprite(p.tex)
        at(s, p.x, p.y)
        if (p.spin) v.spins.push([s, p.spin]); if (p.pulse) v.pulses.push([s, p.pulse])
      }
      if (a.turret) { v.turret = sprite(a.turret); v.turret.y = -a.height * K; root.addChild(v.turret) }
      if (e.progress >= 0) {
        v.reveal = new Sprite(); v.reveal.anchor.set(0.5, 1); root.addChild(v.reveal)
        for (const c of root.children) if (c !== v.body && c !== v.reveal) c.visible = false
      }
      place(this.layers.things); root.zIndex = e.ty + e.def.size[1] - 0.4
      return v
    }
    const a = unitArt(e.type, e.owner), air = e.def.kind === 'air', k = K * a.scale
    v.shadow = sprite(a.body[0], k * (air ? 0.9 : 1)); v.shadow.tint = 0; v.shadow.alpha = air ? 0.28 : 0.4
    v.shadow.position.set(air ? 26 : 2.5, air ? 40 : 4); root.addChild(v.shadow)
    v.body = sprite(a.body[0], k); root.addChild(v.body)
    if (a.body.length > 1) v.frames = a.body.map(b => texture(b))
    if (a.turret) { v.turret = sprite(a.turret, k); root.addChild(v.turret) }
    for (const r of a.rotor ?? []) { const s = sprite(r.tex, k); root.addChild(s); v.spins.push([s, 26]) }
    place(air ? this.layers.sky : this.layers.things)
    return v
  }

  private animate(v: View, e: Ent, x: number, y: number, dt: number) {
    v.recoil *= Math.exp(-dt * 14)
    for (const [s, q] of v.pulses) s.alpha = 0.55 + 0.35 * Math.sin(this.time * q * 2 + e.id)
    const busy = e.def.kind !== 'building' || e.queue.length > 0 || !e.def.trains.length
    for (const [s, q] of v.spins) s.rotation += q * dt * (busy ? 1 : 0.25)
    if (e.owner < 0) { if (e.type === 'tree') v.body.skew.x = Math.sin(this.time * 0.9 + e.x * 0.5 + e.y * 0.3) * 0.018; return }
    if (e.def.kind === 'building') {
      if (v.reveal) {
        if (e.progress < 0) { v.reveal.destroy(); v.reveal = undefined; v.body.alpha = 1; v.body.tint = 0xffffff; for (const c of v.root.children) c.visible = true }
        else { // hologramme bleu, matérialisé de bas en haut
          const full = texture(buildingArt(e.type, e.owner).tex), k = e.progress / ((e.def.cost[0] || e.def.cost[1]) * 30), hpx = Math.max(2, Math.round(full.height * k))
          v.body.tint = 0x58c8ff; v.body.alpha = 0.3 + Math.sin(this.time * 5) * 0.06
          if (v.anim !== hpx) { v.anim = hpx; const old = v.reveal.texture; v.reveal.texture = new Texture({ source: full.source, frame: new Rectangle(0, full.height - hpx, full.width, hpx) }); if (old !== Texture.EMPTY) old.destroy(false) }
          v.reveal.scale.set(K); v.reveal.y = (full.height * K) / 2
        }
      }
      if (v.turret) { v.turret.rotation = e.aim; const a = buildingArt(e.type, e.owner); v.turret.position.set(-Math.cos(e.aim) * v.recoil * 3, -a.height * K - Math.sin(e.aim) * v.recoil * 3) }
      if (e.progress < 0 && e.hp < e.def.hp * 0.5 && Math.random() < dt * 9 * (1 - e.hp / e.def.hp)) {
        const fx = e.tx + 0.5 + Math.random() * (e.def.size[0] - 1), fy = e.ty + 0.5 + Math.random() * (e.def.size[1] - 1)
        this.particles.emit('smoke', fx, fy, { life: 2, size: 0.9, tint: 0x25211f, a: 0.6, vx: 0.3, vy: -0.9, grow: 0.8 }); this.particles.emit('smoke', fx, fy, { life: 0.5, size: 0.7, tint: 0xff8a2a, add: true, vy: -0.8 })
      }
      if (e.type === 'nukepowerplant' && e.progress < 0 && Math.random() < dt * 3) this.particles.emit('smoke', e.tx + (Math.random() < 0.5 ? 1.56 : 3.1), e.ty + 1.4 + Math.random(), { life: 2.6, size: 1.1, tint: 0xe8f4ee, a: 0.22, vx: 0.25, vy: -0.6, grow: 0.7 })
      return
    }
    const air = e.def.kind === 'air'
    v.root.position.set(x * T, y * T + (air ? Math.sin(this.time * 2 + e.id) * 1.5 : 0)); v.root.zIndex = y + 0.3
    const face = e.def.kind === 'infantry' && e.auto ? e.aim : e.dir
    v.body.rotation = face; v.shadow!.rotation = face
    if (v.turret) { v.turret.rotation = e.aim; v.turret.position.set(-Math.cos(e.aim) * v.recoil * 2.5, -Math.sin(e.aim) * v.recoil * 2.5) } else v.body.position.set(-Math.cos(face) * v.recoil * 1.2, -Math.sin(face) * v.recoil * 1.2)
    if (v.frames) { v.anim += e.moving ? dt * this.speed * (3.5 + e.def.speed * 2.5) : 0; v.body.texture = v.frames[e.moving ? Math.floor(v.anim) % 4 : 0] }
    if (e.moving && e.def.kind === 'vehicle' && Math.random() < dt * 7) this.particles.emit('smoke', x - Math.cos(e.dir) * 0.6, y - Math.sin(e.dir) * 0.6, { life: 0.9, size: 0.45, tint: parseInt(this.biome.ground[1].slice(1), 16), a: 0.4, grow: 1.4, layer: this.layers.ground })
    if (e.type === 'jet' && e.moving) this.particles.emit('glow', x - Math.cos(e.dir) * 1.3, y - Math.sin(e.dir) * 1.3, { life: 0.18, size: 0.7, tint: 0xff9a40, add: true, layer: this.layers.sky })
    const g = e.work && !e.def.heals ? this.sim.ents.get(e.work) : undefined
    if (g && Math.random() < dt * 26) { // arc de soudure ou de récolte
      const own = g.owner >= 0, tint = own ? 0x7fdcff : g.held[1] > 0 ? 0xff9a40 : 0xb4ff7a
      const gx = g.tx + 0.3 + Math.random() * (g.def.size[0] - 0.6), gy = g.ty + 0.3 + Math.random() * (g.def.size[1] - 0.6)
      const tx = own && g.def.kind !== 'building' ? g.x : Math.min(Math.max(gx, x - 2), x + 2), ty = own && g.def.kind !== 'building' ? g.y : Math.min(Math.max(gy, y - 2), y + 2), d = Math.hypot(tx - x, ty - y)
      this.particles.emit('glow', (x + tx) / 2, (y + ty) / 2, { life: 0.12, size: 0.2, stretch: d / 0.2, rot: Math.atan2(ty - y, tx - x), tint, add: true, a: 0.8 })
      this.particles.emit('glow', tx, ty, { life: 0.2, size: 0.8, tint, add: true, a: 0.7 }); this.particles.sparks(tx, ty, 2, 1.8, tint, 0.1)
    }
  }
}
