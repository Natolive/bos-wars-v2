// Réglage de la vitesse de jeu, mémorisé d'une partie à l'autre.
import { game, renderer } from '../game/state.ts'
import { $ } from './dom.ts'
import { say } from './log.ts'

export const SPEEDS = [1, 1.5, 2, 3]
const DEFAULT = 2
export const speedLabel = (s: number) => `×${s.toLocaleString('fr-FR')}`

export function setSpeed(s: number) {
  game.speed = renderer.speed = s
  game.panelsDirty = true // les durées affichées en dépendent
  localStorage.setItem('speed', String(s))
  $('#speed').textContent = speedLabel(s)
  const radio = $<HTMLInputElement>(`input[name="speed"][value="${s}"]`)
  if (radio) radio.checked = true
}

export function restoreSpeed() {
  const saved = Number(localStorage.getItem('speed') ?? DEFAULT)
  setSpeed(SPEEDS.includes(saved) ? saved : DEFAULT)
}

export function shiftSpeed(by: number) {
  const s = SPEEDS[SPEEDS.indexOf(game.speed) + by]
  if (!s) return
  setSpeed(s)
  say(`Vitesse ${speedLabel(s)}`)
}

export const cycleSpeed = () => setSpeed(SPEEDS[(SPEEDS.indexOf(game.speed) + 1) % SPEEDS.length])
