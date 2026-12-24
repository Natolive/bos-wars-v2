// Sons et messages en réaction aux événements de la partie.
import { blip, effect, soundOf, voice } from '../audio/sound.ts'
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

/** Cycles entre deux coups d'outil d'une unité, et entre deux bruits d'un atelier, à la vitesse ×1. */
const WORK_EVERY = 24, WORKSHOP_EVERY = 40
const WORKSHOPS = ['vfac', 'aircraftfactory']

/** Chantiers, réparations, récoltes, soins et ateliers : à appeler après chaque cycle. */
export function workSounds() {
  const { sim } = game
  for (const e of sim.ents.values()) {
    const shop = WORKSHOPS.includes(e.type) && e.progress < 0 && e.queue.length > 0
    if (!e.work && !shop) continue
    if ((sim.tick + e.id * 7) % Math.round((shop ? WORKSHOP_EVERY : WORK_EVERY) * game.speed)) continue // chacun à son tour, au même rythme à toute vitesse
    if (e.want && !(e.got[0] || e.got[1])) continue // travail à l'arrêt, faute de ressources
    effect(soundOf(shop ? 'engineer' : e.type, 'work'), volume(e.x, e.y) * (shop ? 0.2 : 0.3), pan(e.x), 0.15)
  }
}

export function react(ev: Ev) {
  switch (ev.t) {
    case 'fire': {
      const { x, y, type } = ev.e
      effect(soundOf(type, 'attack'), volume(x, y) * 0.22, pan(x), ev.missile === 'bullet' ? 0.12 : 0.05)
      return
    }
    case 'impact':
      effect(ev.missile === 'grenade' ? 'grenade' : 'impact', volume(ev.x, ev.y) * 0.35, pan(ev.x))
      return
    case 'die': {
      const { x, y, def, owner, type } = ev.e
      if (owner < 0) return
      effect(soundOf(type, 'dead') ?? (def.kind === 'building' ? 'collapse' : 'impact'), volume(x, y) * 0.4, pan(x))
      if (owner === ME && def.kind === 'building') say(`Bâtiment perdu : ${def.name}`, true)
      return
    }
    case 'ready':
      if (ev.e.owner === ME) { if (!voice(ev.e.type, 'ready')) blip(520); say(`${ev.e.def.name} : prêt`) }
      return
    case 'built':
      if (ev.e.owner === ME) { voice(ev.e.type, 'ready'); say(`${ev.e.def.name} : construction terminée`) }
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
  if (!voice(e.type, 'help')) blip(220, 0.3, 0.12)
}
