// Ce que le joueur a sélectionné et ce qui se trouve sous son curseur.
import { voice } from '../audio/sound.ts'
import { isHotspot, type Ent } from '../sim/types.ts'
import { isKnown } from '../sim/vision.ts'
import { camera, game, ME, selection } from './state.ts'

/** Entités sélectionnées qui m'appartiennent, puis seulement les mobiles. */
export const mine = () => [...selection].map(id => game.sim.get(id)).filter((e): e is Ent => e?.owner === ME)
export const mobile = () => mine().filter(e => e.def.kind !== 'building')
export const idleWorkers = () => game.sim.owned(ME).filter(e => e.def.worker && !e.orders.length)

/** La première entité sélectionnée répond, si elle est à moi et achevée. */
function answer() {
  const e = mine()[0]
  if (e && e.progress < 0) voice(e.type, 'selected')
}

export function select(ids: Iterable<number>) {
  selection.clear()
  for (const id of ids) selection.add(id)
  game.building = false
  game.panelsDirty = true
  answer()
}

/** Entité sous un point de l'écran ; les unités passent avant les bâtiments, eux-mêmes avant les points chauds. */
export function pick(sx: number, sy: number): Ent | undefined {
  const { x, y } = camera.toWorld(sx, sy)
  let best: Ent | undefined, bestScore = Infinity
  for (const e of game.sim.ents.values()) {
    if (!isKnown(game.sim, e, ME)) continue
    let score: number
    if (e.def.kind === 'building' || e.owner < 0) {
      const [w, h] = e.def.size
      if (x < e.tx || y < e.ty || x >= e.tx + w || y >= e.ty + h) continue
      score = isHotspot(e.type) ? 3 : 2
    } else {
      score = Math.hypot(e.x - x, e.y - y)
      if (score >= e.def.radius + 0.35) continue
    }
    if (score < bestScore) { bestScore = score; best = e }
  }
  return best
}

/** Clic simple ; avec `add` (Maj), ajoute ou retire de la sélection. */
export function selectAt(sx: number, sy: number, add: boolean) {
  const e = pick(sx, sy)
  if (!add) selection.clear()
  if (e && add && selection.has(e.id)) selection.delete(e.id)
  else if (e) {
    if (e.owner !== ME) selection.clear()
    selection.add(e.id)
  }
  tidy()
}

/** Cadre, en pixels d'écran : seulement mes unités mobiles. */
export function selectBox([ax, ay, bx, by]: [number, number, number, number], add: boolean) {
  const a = camera.toWorld(Math.min(ax, bx), Math.min(ay, by)), b = camera.toWorld(Math.max(ax, bx), Math.max(ay, by)), m = 0.3
  if (!add) selection.clear()
  for (const e of game.sim.owned(ME))
    if (e.def.kind !== 'building' && e.x > a.x - m && e.x < b.x + m && e.y > a.y - m && e.y < b.y + m) selection.add(e.id)
  tidy()
}

/** Une sélection multiple ne contient que mes entités. */
function tidy() {
  for (const id of selection) if (selection.size > 1 && game.sim.get(id)?.owner !== ME) selection.delete(id)
  game.building = false
  game.panelsDirty = true
  answer()
}

/** Double clic : toutes mes entités du même type visibles à l'écran. */
export function selectSameType(sx: number, sy: number) {
  const type = pick(sx, sy)
  if (type?.owner !== ME) return
  const a = camera.toWorld(0, 0), b = camera.toWorld(innerWidth, innerHeight)
  for (const e of game.sim.owned(ME)) if (e.type === type.type && e.x > a.x && e.x < b.x && e.y > a.y && e.y < b.y) selection.add(e.id)
  game.panelsDirty = true
}

/** Rappelle un groupe ; un second appel y amène la caméra. */
export function recallGroup(n: number) {
  const ids = game.groups[n]?.filter(id => game.sim.get(id))
  if (!ids) return
  const same = ids.length === selection.size && ids.every(id => selection.has(id))
  select(ids)
  if (same && ids.length) camera.moveTo(game.sim.get(ids[0])!)
}

let idleIndex = 0
export function selectNextIdle() {
  const list = idleWorkers()
  if (!list.length) return
  const e = list[idleIndex++ % list.length]
  select([e.id])
  camera.moveTo(e)
}
