// Ce que l'IA a vu de l'armée adverse, et l'unité qui y répond le mieux.
import { DEFS, type Def } from '../data/units.ts'
import type { World } from '../sim/world.ts'

/** Valeur militaire : le coût de ce qui tire encore. */
export const worth = (d: Def, health = 1) => (d.range ? (d.cost[0] + d.cost[1]) * health : 0)

/** Dégâts moyens par cycle d'une unité contre une autre. */
function firepower(a: Def, b: Def) {
  if (!(b.kind === 'air' ? a.hitsAir : a.hitsLand)) return 0
  return ((Math.max(a.dmg - b.armor, 1) + a.pierce) * a.shots.length) / a.period
}

export class Scout {
  private world: World
  private me: number
  /** unités ennemies aperçues : identifiant → type */
  private seen = new Map<number, string>()

  constructor(world: World, me: number) {
    this.world = world
    this.me = me
  }

  update() {
    for (const id of this.seen.keys()) if (!this.world.get(id)) this.seen.delete(id)
    for (const e of this.world.ents.values())
      if (e.owner >= 0 && e.owner !== this.me && e.def.range && e.def.kind !== 'building' && this.world.isSeen(e, this.me)) this.seen.set(e.id, e.type)
  }

  /** Meilleur rapport entre dégâts infligés, résistance et coût face à ce qui a été vu. */
  counter(options: string[]) {
    // Sans information : infanterie, blindés et bâtiments à parts égales.
    const foes = this.seen.size ? [...this.seen.values(), 'vault'] : ['assault', 'tank', 'vault']
    const score = (type: string) => {
      const d = DEFS[type]; if (!d.range || type === 'artil') return 0
      const dealt = foes.reduce((s, f) => s + firepower(d, DEFS[f]) / DEFS[f].hp, 0)
      const taken = foes.reduce((s, f) => s + (DEFS[f].range ? firepower(DEFS[f], d) / d.hp : 0), 0.002)
      return dealt / taken / (d.cost[0] + d.cost[1]) ** 2
    }
    return [...options].sort((a, b) => score(b) - score(a))[0]
  }
}
