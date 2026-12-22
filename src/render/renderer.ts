// Assemble les couches de la scène et les dessine à chaque image.
import { Application, Container, Sprite, TilingSprite } from 'pixi.js'
import { BIOMES } from '../art/biomes.ts'
import { bridge } from '../art/bridge.ts'
import { liquid, terrain } from '../art/terrain.ts'
import type { Sim } from '../sim/sim.ts'
import type { Ev } from '../sim/types.ts'
import { Camera } from './camera.ts'
import { Effects } from './effects.ts'
import { EntityViews, type Layers } from './entity-views.ts'
import { Fog } from './fog.ts'
import { Overlay } from './overlay.ts'
import { Particles } from './particles.ts'
import { ShotViews } from './shots.ts'
import { T, texture } from './textures.ts'

export class Renderer {
  readonly camera = new Camera()
  readonly overlay: Overlay
  private app = new Application()
  private world = new Container()
  private layers: Layers = {
    ground: new Container(),
    things: new Container({ sortableChildren: true }),
    sky: new Container(),
    fx: new Container(),
  }
  private particles = new Particles(this.layers.fx, this.layers.ground)
  private views = new EntityViews(this.layers, this.particles)
  private effects = new Effects(this.particles, this.camera, this.views)
  private shots = new ShotViews(this.particles)
  private liquids: TilingSprite[] = []
  private flow = 0
  private fog!: Fog
  private time = 0
  private frame = 0

  constructor() {
    this.overlay = new Overlay(this.camera, this.views, this.layers.fx)
  }

  async init(host: HTMLElement) {
    await this.app.init({
      background: '#05080c', resizeTo: window, antialias: true, preference: 'webgl',
      resolution: Math.min(2, devicePixelRatio), autoDensity: true,
    })
    host.appendChild(this.app.canvas)
    this.app.stage.addChild(this.world)
  }

  set speed(s: number) { this.views.speed = s }

  load(sim: Sim, mapId: string) {
    const biome = BIOMES[mapId], w = sim.w * T, h = sim.h * T
    for (const c of [this.world, ...Object.values(this.layers)]) c.removeChildren()
    this.particles.clear()
    this.shots.clear()
    this.effects.sim = this.shots.sim = sim
    this.views.load(sim, biome)
    this.overlay.load(sim)

    this.flow = biome.lava ? 3 : 7
    this.liquids = [0, 1].map(layer => {
      const s = new TilingSprite({ texture: texture(liquid(biome.lava, layer)), width: w, height: h })
      s.tileScale.set(0.6 + layer * 0.15)
      if (layer) s.blendMode = 'add'
      return s
    })
    const land = new Sprite(texture(terrain(sim.w, sim.h, sim.tiles, biome)))
    land.width = w
    land.height = h
    const deck = bridge(sim.w, sim.tiles), spans: Sprite[] = []
    if (deck) {
      const s = new Sprite(texture(deck.tex))
      s.position.set(deck.x * T, deck.y * T)
      s.width = deck.w * T
      s.height = deck.h * T
      spans.push(s)
    }
    this.fog = new Fog(sim)
    const { ground, things, sky, fx } = this.layers
    things.tint = biome.light
    this.world.addChild(...this.liquids, land, ...spans, ground, this.overlay.below, things, sky, fx, this.fog.sprite, this.overlay.above, this.overlay.labels)
  }

  play(ev: Ev) { this.effects.play(ev) }

  /** `alpha` : avancement entre deux cycles de simulation, de 0 à 1. */
  render(alpha: number, dt: number) {
    this.time += dt
    this.frame++
    this.placeCamera(dt)
    const [deep, crest] = this.liquids, t = this.time * this.flow
    deep.tilePosition.set(t, t * 0.6)
    crest.tilePosition.set(-t * 0.8, t)
    this.views.render(this.camera, alpha, dt)
    this.shots.render(alpha)
    this.particles.update(dt)
    this.overlay.render(alpha, dt)
    if (this.frame % 3 === 0) this.fog.update()
    this.app.render()
  }

  private placeCamera(dt: number) {
    const cam = this.camera, { width, height } = this.app.screen
    cam.width = width
    cam.height = height
    const j = cam.jitter(dt), k = T * cam.zoom
    this.world.scale.set(cam.zoom)
    this.world.position.set(width / 2 - cam.x * k + j.x, height / 2 - cam.y * k + j.y)
  }
}
