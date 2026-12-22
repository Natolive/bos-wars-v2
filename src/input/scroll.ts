// Défilement de la caméra au clavier et aux bords de l'écran.
import { camera, game } from '../game/state.ts'
import { arrows } from './keyboard.ts'
import { isDragging, mouse } from './pointer.ts'

const EDGE = 6
const SPEED = 26

export function scrollCamera(dt: number) {
  if (game.paused || isDragging()) return
  const { x, y, inside } = mouse, step = (SPEED * dt) / camera.zoom
  const on = (key: string, edge: boolean) => +(arrows.has(key) || (inside && edge))
  camera.x += (on('arrowright', x > innerWidth - EDGE) - on('arrowleft', x < EDGE)) * step
  camera.y += (on('arrowdown', y > innerHeight - EDGE) - on('arrowup', y < EDGE)) * step
}
