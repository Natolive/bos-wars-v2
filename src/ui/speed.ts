// Réglage de la vitesse de jeu, mémorisé d'une partie à l'autre.
import { game, renderer } from '../game/state.ts'
import { SPEEDS } from '../net/protocol.ts'
import { $ } from './dom.ts'
import { say } from './log.ts'

const DEFAULT = 2
export const speedLabel = (s: number) => `×${s.toLocaleString('fr-FR')}`

export { SPEEDS }

export function setSpeed(s: number, remember = true) {
  game.speed = renderer.speed = s
  game.panelsDirty = true // les durées affichées en dépendent
  if (remember) localStorage.setItem('speed', String(s))
  $('#speed').textContent = speedLabel(s)
  const radio = $<HTMLInputElement>(`input[name="speed"][value="${s}"]`)
  if (radio) radio.checked = true
}

export function restoreSpeed() {
  const saved = Number(localStorage.getItem('speed') ?? DEFAULT)
  setSpeed(SPEEDS.includes(saved) ? saved : DEFAULT)
}

/** En ligne, les deux joueurs partagent la vitesse choisie à la création. */
function locked() {
  if (game.net) say('La vitesse a été fixée par le créateur de la partie.')
  return !!game.net
}

export function shiftSpeed(by: number) {
  if (locked()) return
  const s = SPEEDS[SPEEDS.indexOf(game.speed) + by]
  if (!s) return
  setSpeed(s)
  say(`Vitesse ${speedLabel(s)}`)
}

export const cycleSpeed = () => { if (!locked()) setSpeed(SPEEDS[(SPEEDS.indexOf(game.speed) + 1) % SPEEDS.length]) }
