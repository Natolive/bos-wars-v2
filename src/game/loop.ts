// Boucle d'affichage : simulation à pas fixe, rendu interpolé, interface dix fois par seconde.
import { scrollCamera } from '../input/scroll.ts'
import { mouse } from '../input/pointer.ts'
import { HZ } from '../sim/types.ts'
import { showResult } from '../ui/dialogs.ts'
import { updateHud } from '../ui/hud.ts'
import { drawMinimap } from '../ui/minimap.ts'
import { react } from './feedback.ts'
import { advance, startDemo } from './match.ts'
import { updateGhost } from './orders.ts'
import { camera, game, renderer } from './state.ts'

const UI_INTERVAL = 100

let last = 0
let pending = 0 // cycles de simulation à rattraper
let uiAt = 0
/** Sur l'écran d'accueil, la caméra suit les derniers tirs. */
let spotlight: { x: number; y: number } | null = null

export function startLoop() {
  last = performance.now()
  requestAnimationFrame(frame)
}

function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!game.paused) simulate(dt)
  if (game.mode === 'menu') followDemo(dt)
  else scrollCamera(dt)
  camera.clamp(game.sim.w, game.sim.h)
  updateGhost(mouse.x, mouse.y)
  renderer.render(game.paused ? 1 : pending, game.paused ? 0 : dt)
  if (game.mode === 'game' && now - uiAt > UI_INTERVAL) {
    uiAt = now
    updateHud()
    drawMinimap()
    if (game.sim.winner >= 0 && !game.over) showResult()
  }
  requestAnimationFrame(frame)
}

function simulate(dt: number) {
  const playing = game.mode === 'game'
  pending += dt * HZ * (playing ? game.speed : 1)
  if (playing) game.played += dt
  for (; pending >= 1; pending--) {
    advance()
    for (const ev of game.sim.events) {
      renderer.play(ev)
      if (playing) react(ev)
      else if (ev.t === 'fire' && ev.e.def.kind !== 'building') spotlight = { x: ev.x, y: ev.y }
    }
    game.sim.events.length = 0
  }
}

function followDemo(dt: number) {
  if (spotlight) {
    camera.x += (spotlight.x + 6 - camera.x) * dt * 0.35
    camera.y += (spotlight.y + 2 - camera.y) * dt * 0.35
  }
  if (game.sim.winner < 0) return
  spotlight = null
  startDemo()
}
