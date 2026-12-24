// Mini-carte, et vignettes des cartes dans le menu.
import { BIOMES } from '../art/biomes.ts'
import { TEAM } from '../art/canvas.ts'
import { basesOf, CATALOG } from '../data/catalog.ts'
import { attackAt, commandAt } from '../game/orders.ts'
import { camera, game, ME, selection, team } from '../game/state.ts'
import { HZ, isHotspot } from '../sim/types.ts'
import { isKnown } from '../sim/vision.ts'
import { noise } from '../util/noise.ts'
import { $ } from './dom.ts'

/** Pixels par case. */
const S = 4
const COLOR = { alert: '#ff5436', selected: '#fff', hotspot: '#ffb14a', rock: '#a08a7a', hidden: '#070b10', fog: 'rgba(5,9,15,.45)' }

const canvas = $<HTMLCanvasElement>('#mini')
const base = document.createElement('canvas')

export function bindMinimap() {
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('pointerdown', e => {
    if (game.paused) return
    const p = pointAt(e)
    if (e.button === 2) commandAt(p.x, p.y, undefined, e.shiftKey)
    else if (game.attacking) attackAt(p.x, p.y, undefined, e.shiftKey)
    else { canvas.setPointerCapture(e.pointerId); camera.moveTo(p) }
  })
  canvas.addEventListener('pointermove', e => { if (e.buttons & 1 && canvas.hasPointerCapture(e.pointerId)) camera.moveTo(pointAt(e)) })
}

/** Position dans le monde ; object-fit: contain laisse des marges autour de l'image. */
function pointAt(e: PointerEvent) {
  const { w, h } = game.sim, r = canvas.getBoundingClientRect(), k = Math.min(r.width / w, r.height / h)
  const clamp = (v: number, max: number) => Math.min(max - 0.5, Math.max(0.5, v))
  return { x: clamp((e.clientX - r.left - (r.width - w * k) / 2) / k, w), y: clamp((e.clientY - r.top - (r.height - h * k) / 2) / k, h) }
}

/** Dessine le terrain ; `bases` ajoute les points chauds et la couleur de chaque base, null si elle reste vide. */
export function paintMap(target: HTMLCanvasElement, id: string, s: number, bases?: (string | null)[]) {
  const { data: { w, h, tiles, units }, biome: theme } = CATALOG[id], biome = BIOMES[theme]
  target.width = w * s
  target.height = h * s
  const g = target.getContext('2d')!
  for (let i = 0; i < tiles.length; i++) {
    const x = i % w, y = Math.floor(i / w)
    if (tiles[i] === 'x') g.fillStyle = '#1c2126'
    else if (tiles[i] === 'w') g.fillStyle = biome.lava ? '#c9481a' : '#1f5d78'
    else if (tiles[i] === 'r') g.fillStyle = '#9aa1a7'
    else g.fillStyle = biome.ground[noise(x * 0.14, y * 0.14) > 0.55 ? 1 : 0]
    g.fillRect(x * s, y * s, s, s)
  }
  g.fillStyle = biome.leaf
  for (const [type, , x, y] of units) if (type.startsWith('tree')) g.fillRect(x * s, y * s, s, s)
  if (!bases) return
  const dot = (x: number, y: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(x * s, y * s, r, 0, 7); g.fill() }
  const size = Math.max(target.width, target.height)
  for (const [type, , x, y] of units) if (isHotspot(type)) dot(x + 1, y + 1, Math.max(1.3 * s, size * 0.006), COLOR.hotspot)
  basesOf(CATALOG[id].data).forEach(({ x, y }, i) => { if (bases[i]) dot(x, y, Math.max(3.4 * s, size * 0.035), bases[i]) })
}

export function loadMinimap(id: string) {
  paintMap(base, id, S)
  canvas.width = base.width
  canvas.height = base.height
}

export function drawMinimap() {
  const g = canvas.getContext('2d')!
  g.drawImage(base, 0, 0)
  drawResources(g)
  drawFog(g)
  drawForces(g)
  drawAlert(g)
  const a = camera.toWorld(0, 0), b = camera.toWorld(innerWidth, innerHeight)
  g.strokeStyle = '#fff'
  g.lineWidth = 2.5
  g.strokeRect(a.x * S, a.y * S, (b.x - a.x) * S, (b.y - a.y) * S)
}

function drawResources(g: CanvasRenderingContext2D) {
  for (const e of game.sim.ents.values()) {
    if (e.owner >= 0 || e.type.startsWith('tree')) continue
    g.fillStyle = isHotspot(e.type) ? COLOR.hotspot : COLOR.rock
    g.fillRect(e.tx * S, e.ty * S, e.def.size[0] * S, e.def.size[1] * S)
  }
}

function drawFog(g: CanvasRenderingContext2D) {
  const { w, players } = game.sim, { visible, explored } = players[ME]
  for (let i = 0; i < visible.length; i++) {
    if (visible[i]) continue
    g.fillStyle = explored[i] ? COLOR.fog : COLOR.hidden
    g.fillRect((i % w) * S, Math.floor(i / w) * S, S, S)
  }
}

function drawForces(g: CanvasRenderingContext2D) {
  const { sim } = game, radars = sim.owned(ME).filter(e => e.def.radar && e.progress < 0)
  for (const e of sim.ents.values()) {
    if (e.owner < 0) continue
    if (!isKnown(sim, e, ME) && !radars.some(r => Math.hypot(r.x - e.x, r.y - e.y) < r.def.radar)) continue
    g.fillStyle = selection.has(e.id) ? COLOR.selected : TEAM[team(e.owner)]
    if (e.def.kind === 'building') g.fillRect(e.tx * S, e.ty * S, e.def.size[0] * S, e.def.size[1] * S)
    else g.fillRect(e.x * S - 3, e.y * S - 3, 6, 6)
  }
}

/** Cercle clignotant sur la dernière attaque subie. */
function drawAlert(g: CanvasRenderingContext2D) {
  const { alert, sim } = game
  if (!alert || sim.tick - alert.tick >= 6 * HZ || sim.tick % 20 >= 12) return
  g.strokeStyle = COLOR.alert
  g.lineWidth = 4
  g.beginPath()
  g.arc(alert.x * S, alert.y * S, 18, 0, 7)
  g.stroke()
}
