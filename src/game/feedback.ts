// Sons et messages en réaction aux événements de la partie.
import { blip, play } from '../audio/sound.ts'
import { HZ, type Ent, type Ev } from '../sim/types.ts'
import { TEAM_NAME } from '../art/canvas.ts'
import { say } from '../ui/log.ts'
import { camera, game, isFoe, ME, team } from './state.ts'

const ALERT_DELAY = 12 * HZ
const OFF_SCREEN = 14

/** Volume selon la distance à la caméra ; muet hors du champ de vision. */
function volume(x: number, y: number) {
  const { sim } = game
  if (!sim.players[ME].visible[(y | 0) * sim.w + (x | 0)]) return 0
  return Math.max(0, 1 - Math.hypot(x - camera.x, y - camera.y) / 26)
}
const pan = (x: number) => (x - camera.x) / 20

export function react(ev: Ev) {
  switch (ev.t) {
    case 'fire': {
      if (ev.missile === 'bomb') return
      const bullet = ev.missile === 'bullet', { x, y, def } = ev.e
      play(!bullet ? 'rocket' : def.kind === 'building' ? 'turret' : 'rifle', volume(x, y) * 0.22, pan(x), bullet ? 0.12 : 0.05)
      return
    }
    case 'impact':
      play(ev.missile === 'grenade' ? 'grenade' : 'impact', volume(ev.x, ev.y) * 0.35, pan(ev.x))
      return
    case 'die': {
      const { x, y, def, owner } = ev.e
      if (owner < 0) return
      play(def.kind === 'building' ? 'collapse' : def.kind === 'infantry' ? 'die' : 'impact', volume(x, y) * 0.4, pan(x))
      if (owner === ME && def.kind === 'building') say(`Bâtiment perdu : ${def.name}`, true)
      return
    }
    case 'ready':
      if (ev.e.owner === ME) { blip(520); say(`${ev.e.def.name} : prêt`) }
      return
    case 'built':
      if (ev.e.owner === ME) { blip(660, 0.14); say(`${ev.e.def.name} : construction terminée`) }
      return
    case 'out':
      if (ev.player === ME) say('Votre base est tombée, votre équipe continue.', true)
      else say(`${isFoe(ev.player) ? 'Ennemi' : 'Allié'} éliminé : ${TEAM_NAME[team(ev.player)]}`, !isFoe(ev.player))
      return
    case 'left':
      say(`${isFoe(ev.player) ? 'Ennemi' : 'Allié'} parti, un bot le remplace : ${TEAM_NAME[team(ev.player)]}`, !isFoe(ev.player))
      return
    case 'hurt':
      if (ev.e.owner === ME) warn(ev.e)
  }
}

/** Prévient d'une attaque hors de l'écran, sans se répéter. */
function warn(e: Ent) {
  const { sim, alert } = game
  if (Math.hypot(e.x - camera.x, e.y - camera.y) <= OFF_SCREEN) return
  if (alert && sim.tick - alert.tick <= ALERT_DELAY) return
  game.alert = { x: e.x, y: e.y, tick: sim.tick }
  say(`${e.def.kind === 'building' ? 'Base' : 'Unités'} sous le feu — Espace pour s’y rendre`, true)
  blip(220, 0.3, 0.12)
}
