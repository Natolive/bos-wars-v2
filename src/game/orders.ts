// Traduit les clics du joueur en ordres pour la simulation, avec leur retour visuel et sonore.
import { blip, effect, voice } from '../audio/sound.ts'
import { DEFS } from '../data/units.ts'
import { ORDER_COLOR } from '../render/routes.ts'
import { canHit } from '../sim/combat.ts'
import { applyCommand, type Command } from '../sim/commands.ts'
import { MAX_QUEUE, overlapsPlan, plannedBuilds } from '../sim/orders.ts'
import { isHotspot, type Ent, type Order } from '../sim/types.ts'
import { say } from '../ui/log.ts'
import { mine, mobile } from './selection.ts'
import { camera, game, isFoe, ME, overlay, selection } from './state.ts'

/** Distance d'aimantation d'une pompe au point chaud le plus proche. */
const SNAP = 2.2
const ids = (us: Ent[]) => us.map(e => e.id)

/** Exécute une commande : tout de suite en solo, au prochain tour commun en ligne. */
export function issue(c: Command) {
  if (game.net) game.net.command(c)
  else applyCommand(game.sim, ME, c)
}
const order = (us: Ent[], o: Order, queued: boolean) => { if (us.length) issue({ t: 'order', ids: ids(us), order: o, queued }) }

/** Clic droit : l'ordre dépend de la cible. */
export function commandAt(x: number, y: number, target: Ent | undefined, queued: boolean) {
  const units = mobile()
  if (!units.length) { setRally(x, y); return }
  const { able, order: special } = contextOrder(units, target)
  if (special) order(able, special, queued)
  const others = special ? units.filter(e => !able.includes(e)) : units
  order(others, { t: 'move', x, y }, queued)
  overlay.ping(x, y, ORDER_COLOR[special?.t ?? 'move'])
  overlay.flashOrders()
  voice(units[0].type, 'acknowledge')
}

/** Ordre qu'appelle la cible, et les unités capables de l'exécuter ; les autres s'y déplacent. */
function contextOrder(units: Ent[], target: Ent | undefined): { able: Ent[]; order?: Order } {
  if (!target) return { able: [] }
  if (isFoe(target.owner)) return { able: units.filter(e => canHit(e.def, target)), order: { t: 'attack', id: target.id } }
  const workers = units.filter(e => e.def.worker)
  if (!workers.length) return { able: [] }
  if (target.owner === ME) {
    const damaged = target.hp < target.def.hp || target.progress >= 0
    return damaged && target.def.kind !== 'infantry' ? { able: workers, order: { t: 'repair', id: target.id } } : { able: [] }
  }
  if (target.owner >= 0) return { able: [] } // à un allié
  return isHotspot(target.type) ? { able: [] } : { able: workers, order: { t: 'harvest', id: target.id } }
}

function setRally(x: number, y: number) {
  const makers = mine().filter(b => b.def.trains.length)
  if (!makers.length) return
  issue({ t: 'rally', ids: ids(makers), x, y })
  overlay.ping(x, y, ORDER_COLOR.move)
}

/** Ajoute une unité à la file de chaque bâtiment, ou cinq avec Maj. */
export function enqueue(makers: Ent[], type: string, shift: boolean) {
  if (makers.every(b => b.queue.length >= MAX_QUEUE)) { say('File d’attente pleine.', true); return }
  issue({ t: 'train', ids: ids(makers), type, count: shift ? 5 : 1 })
  blip(480)
}

export function attackAt(x: number, y: number, target: Ent | undefined, queued: boolean) {
  const units = mobile()
  order(units, target && isFoe(target.owner) ? { t: 'attack', id: target.id } : { t: 'amove', x, y }, queued)
  overlay.ping(x, y, ORDER_COLOR.amove)
  overlay.flashOrders()
  if (!queued) game.attacking = false
  game.panelsDirty = true
  if (units.length) voice(units[0].type, 'acknowledge')
}

export function recycle(target: Ent, queued: boolean) {
  const units = mobile()
  order(units, { t: 'harvest', id: target.id }, queued)
  if (units.length) voice(units[0].type, 'acknowledge')
  overlay.flashOrders()
  say(`Recyclage : ${target.def.name}`)
}

/** Aperçu du bâtiment à poser, sous le curseur. */
export function updateGhost(sx: number, sy: number) {
  const type = game.placing
  if (!type) { overlay.ghost = null; return }
  const { x, y } = camera.toWorld(sx, sy), [w, h] = DEFS[type].size
  let tx = Math.round(x - w / 2), ty = Math.round(y - h / 2)
  if (type === 'magmapump') {
    let nearest = SNAP
    for (const e of game.sim.ents.values()) {
      const d = isHotspot(e.type) ? Math.hypot(e.x - x, e.y - y) : Infinity
      if (d < nearest) { nearest = d; tx = e.tx; ty = e.ty }
    }
  }
  overlay.ghost = { type, tx, ty, ok: game.sim.canPlace(type, tx, ty, ME) && !overlapsPlan(plannedBuilds(game.sim, ME), tx, ty, [w, h]) }
}

/** Pose le bâtiment de l'aperçu ; `more` (Maj) garde l'outil en main. */
export function placeBuilding(more: boolean) {
  const g = overlay.ghost
  if (!g) return
  if (!g.ok) {
    const taken = overlapsPlan(plannedBuilds(game.sim, ME), g.tx, g.ty, DEFS[g.type].size)
    say(taken ? 'Un bâtiment est déjà prévu ici.' : g.type === 'magmapump' ? 'La pompe se construit sur un point chaud exploré.' : 'Emplacement impossible.', true)
    blip(180, 0.12, 0.08)
    return
  }
  const engineers = mine().filter(e => e.type === 'engineer')
  const queued = more || engineers.some(e => e.orders[0]?.t === 'build')
  order(engineers, { t: 'build', type: g.type, tx: g.tx, ty: g.ty }, queued)
  overlay.flashOrders()
  effect('click', 0.5)
  if (engineers.length) voice('engineer', 'acknowledge')
  if (more) return
  game.placing = null
  game.building = false
  game.panelsDirty = true
}

/** Échap : abandonne l'outil en main, sinon ferme la liste, sinon vide la sélection. */
export function cancel() {
  if (game.placing || game.attacking) { game.placing = null; game.attacking = false }
  else if (game.building) game.building = false
  else selection.clear()
  game.panelsDirty = true
}
