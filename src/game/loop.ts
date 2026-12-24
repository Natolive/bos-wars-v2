// Boucle d'affichage : simulation à pas fixe, rendu interpolé, interface dix fois par seconde.
import { scrollCamera } from '../input/scroll.ts'
import { mouse } from '../input/pointer.ts'
import { TURN_TICKS } from '../net/protocol.ts'
import { HZ } from '../sim/types.ts'
import { showResult } from '../ui/dialogs.ts'
import { updateHud } from '../ui/hud.ts'
import { drawMinimap } from '../ui/minimap.ts'
import { react, workSounds } from './feedback.ts'
import { advance, startDemo } from './match.ts'
import { updateGhost } from './orders.ts'
import { camera, game, ME, renderer } from './state.ts'

const UI_INTERVAL = 100
/** En ligne : cycles d'avance tolérés avant d'accélérer, et temps de calcul maximal par image pour rattraper. */
const MAX_LATE = 9
const CATCH_UP_MS = 25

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
    const forfeit = !!game.net?.foeLeft && !game.net.turns.length && game.sim.winner < 0
    const { players, winner } = game.sim, beaten = players.every(p => p.out || p.team !== players[ME].team)
    if ((winner >= 0 || beaten || forfeit) && !game.over) showResult(forfeit)
  }
  requestAnimationFrame(frame)
}

function simulate(dt: number) {
  const playing = game.mode === 'game'
  const late = game.net ? game.net.turns.length * TURN_TICKS - MAX_LATE : 0
  const deadline = performance.now() + CATCH_UP_MS
  pending += dt * HZ * (playing ? game.speed : 1) * (1 + Math.max(0, late) / 15)
  if (playing) game.played += dt
  for (; pending >= 1; pending--) {
    if (!advance()) { pending = 1; return }
    for (const ev of game.sim.events) {
      renderer.play(ev)
      if (playing) react(ev)
      else if (ev.t === 'fire' && ev.e.def.kind !== 'building') spotlight = { x: ev.x, y: ev.y }
    }
    game.sim.events.length = 0
    if (playing) workSounds()
    if (game.net && performance.now() > deadline) { pending %= 1; return }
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
