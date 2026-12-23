// Point d'entrée de la simulation : enchaîne les systèmes à chaque cycle et expose les commandes.
// Rien ici ne touche au DOM : le même code tourne dans le navigateur et dans les tests.
import { DEFS } from '../data/units.ts'
import { updateUnit } from './behavior.ts'
import { fight, updateShots } from './combat.ts'
import { requested, updateEconomy } from './economy.ts'
import { separateUnits } from './movement.ts'
import { cancelTraining, issueOrder, queueTraining, stopUnits } from './orders.ts'
import { HZ, type MapData, type Order } from './types.ts'
import { checkEnd, updateVision } from './vision.ts'
import { World } from './world.ts'
import { hypot } from '../util/math.ts'

export class Sim extends World {
  constructor(map: MapData, seed = 1, teams?: number[]) {
    super(map, seed, teams)
    this.refreshBuckets(); updateVision(this)
    // Les abords de la base sont déjà cartographiés : on voit ses premiers points chauds.
    for (const e of this.ents.values()) if (e.type === 'vault' && e.owner >= 0)
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (hypot(x + 0.5 - e.x, y + 0.5 - e.y) < 15) this.players[e.owner].explored[y * this.w + x] = 1
  }

  step() {
    this.tick++
    this.pathBudget = 12
    this.refreshBuckets()
    for (const e of this.ents.values()) { e.px = e.x; e.py = e.y; e.want = null; e.work = 0; e.moving = false }
    for (const p of this.players) { p.prod = [0, 0]; p.cap = [0, 0] }
    for (const e of [...this.ents.values()]) {
      if (e.dead || e.owner < 0) continue
      const p = this.players[e.owner]
      if (e.def.kind === 'building') {
        if (e.progress >= 0) continue
        for (const r of [0, 1] as const) { p.prod[r] += e.def.produces[r] * e.efficiency; p.cap[r] += e.def.stores[r] * HZ }
        if (e.queue.length) e.want = requested(e.def.rate, DEFS[e.queue[0]].cost)
        if (e.def.range) fight(this, e)
      } else updateUnit(this, e)
    }
    updateEconomy(this)
    separateUnits(this)
    updateShots(this)
    if (this.tick % 6 === 0) updateVision(this)
    if (this.tick % HZ === 0) checkEnd(this)
  }

  // --- Commandes

  order(ids: Iterable<number>, o: Order, queued = false) { issueOrder(this, ids, o, queued) }
  stop(ids: Iterable<number>) { stopUnits(this, ids) }
  train(id: number, type: string) { return queueTraining(this, id, type) }
  cancelTrain(id: number, index: number) { cancelTraining(this, id, index) }
  destroy(id: number) { const e = this.get(id); if (e) this.kill(e, null) }
}
