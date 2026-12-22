// Conduite d'un assaut : le groupe avance par étapes, attend les retardataires et se replie s'il est dépassé.
import type { Sim } from '../sim/sim.ts'
import { HZ, type Ent } from '../sim/types.ts'
import { worth } from './scout.ts'

/** Longueur d'une étape et rayon du groupe, en cases. */
const LEG = 16
const GROUP = 9
/** Part du groupe à réunir avant de repartir, et attente maximale. */
const GATHERED = 0.7
const PATIENCE = 20 * HZ

const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

export class Assault {
  private sim: Sim
  private me: number
  private clever: boolean
  private ids = new Set<number>()
  private waitingSince = 0
  /** supériorité ennemie tolérée ; augmente à chaque repli pour ne pas reculer sans fin */
  private nerve = 1.6

  constructor(sim: Sim, me: number, clever: boolean) {
    this.sim = sim
    this.me = me
    this.clever = clever
  }

  add(id: number) { this.ids.add(id) }
  has(id: number) { return this.ids.has(id) }

  update(mine: Ent[]) {
    const squad = mine.filter(e => this.ids.has(e.id))
    this.ids = new Set(squad.map(e => e.id))
    if (!squad.length) return
    const lead = this.leader(squad)
    if (this.clever && this.outmatched(lead, squad)) { this.retreat(squad, mine); return }
    const idle = squad.filter(e => !e.orders.length && !e.auto)
    if (!idle.length) { this.waitingSince = this.sim.tick; return }
    const target = this.target(lead)
    if (!target) return
    if (!this.clever) { this.send(idle, target); return }

    const near = squad.filter(e => gap(e, lead) < GROUP)
    if (near.length < squad.length * GATHERED && this.sim.tick - this.waitingSince < PATIENCE) {
      this.send(idle.filter(e => gap(e, lead) >= GROUP), lead)
      return
    }
    // Des combats en cours à côté : on les rejoint avant de repartir.
    const fighting = near.find(e => e.auto)
    this.waitingSince = this.sim.tick
    this.send(idle, fighting ?? this.nextStop(lead, target))
  }

  private send(units: Ent[], at: { x: number; y: number }) {
    if (units.length) this.sim.order(units.map(e => e.id), { t: 'amove', x: at.x, y: at.y })
  }

  /** L'unité la plus centrale du groupe. */
  private leader(squad: Ent[]) {
    const x = squad.reduce((s, e) => s + e.x, 0) / squad.length, y = squad.reduce((s, e) => s + e.y, 0) / squad.length
    return squad.reduce((a, b) => gap(b, { x, y }) < gap(a, { x, y }) ? b : a)
  }

  private outmatched(lead: Ent, squad: Ent[]) {
    let foes = 0
    for (const e of this.sim.ents.values())
      if (e.owner >= 0 && e.owner !== this.me && e.progress < 0 && gap(e, lead) < GROUP + 3 && this.sim.isSeen(e, this.me)) foes += worth(e.def, e.hp / e.def.hp)
    return foes > this.nerve * squad.reduce((s, e) => s + (gap(e, lead) < GROUP ? worth(e.def, e.hp / e.def.hp) : 0), 0)
  }

  /** Les survivants rentrent et comptent pour l'assaut suivant. */
  private retreat(squad: Ent[], mine: Ent[]) {
    const home = mine.find(e => e.type === 'vault')
    if (!home) return
    this.nerve *= 1.3
    this.ids.clear()
    this.sim.order(squad.map(e => e.id), { t: 'move', x: home.x, y: home.ty + home.def.size[1] + 2 })
  }

  /** Le bâtiment le plus proche ; l'IA avisée préfère l'économie et évite les tourelles. */
  private target(lead: Ent) {
    const foes = [...this.sim.ents.values()].filter(e => e.owner >= 0 && e.owner !== this.me), turrets = foes.filter(e => e.def.kind === 'building' && e.def.range)
    const cost = (e: Ent) => {
      let c = gap(e, lead) + (e.def.kind === 'building' ? 0 : 15)
      if (this.clever) c += turrets.filter(t => gap(t, e) < 7).length * 4 - (e.def.produces[0] || e.def.produces[1] ? 8 : 0)
      return c
    }
    return foes.reduce<Ent | undefined>((a, b) => !a || cost(b) < cost(a) ? b : a, undefined)
  }

  /** Point du trajet situé une étape plus loin, ou la cible si elle est à portée d'étape. */
  private nextStop(lead: Ent, target: Ent) {
    if (gap(lead, target) < LEG) return target
    const path = lead.def.kind === 'air' ? [] : this.sim.paths.find(lead, target.x, target.y, 1, 0, 0)
    let left = LEG, x = lead.x, y = lead.y
    for (let i = 0; i < path.length; i += 2) {
      const d = Math.hypot(path[i] - x, path[i + 1] - y)
      if (d >= left) return { x: x + ((path[i] - x) * left) / d, y: y + ((path[i + 1] - y) * left) / d }
      left -= d; x = path[i]; y = path[i + 1]
    }
    return target
  }
}
