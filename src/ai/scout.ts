// Ce que l'IA a vu de l'armée adverse, l'unité qui y répond le mieux, et l'issue probable d'un combat.
import { DEFS, type Def } from '../data/units.ts'
import type { Ent } from '../sim/types.ts'
import type { World } from '../sim/world.ts'
import { MATCHUPS } from './matchups.ts'
import { hypot } from '../util/math.ts'

/** Coût ramené à une seule unité : le magma est environ 2,5 fois plus rare. */
export const price = (d: Def) => d.cost[0] + 2.5 * d.cost[1]
/** Valeur militaire : le coût de ce qui tire encore. */
export const worth = (e: Ent) => (e.def.range && e.progress < 0 ? price(e.def) * (e.hp / e.def.hp) : 0)
export const total = (es: Ent[]) => es.reduce((s, e) => s + worth(e), 0)

const edge = (a: string, b: string) => MATCHUPS[a]?.[b] ?? -(MATCHUPS[b]?.[a] ?? 0)

/** Rapport de force : au-dessus de 1, `us` devrait l'emporter. Tient compte des types en présence. */
export function odds(us: Ent[], them: Ent[]) {
  const a = total(us), b = total(them)
  if (!b) return Infinity
  if (!a) return 0
  let e = 0
  for (const u of us) for (const t of them) e += (worth(u) / a) * (worth(t) / b) * edge(u.type, t.type)
  return (a / b) * (1 + e / 2) / (1 - e / 2)
}

/** Poids de la réponse à l'ennemi, face à la variété et à l'énergie disponible. */
const RESPONSE = 3
/** Armée supposée tant qu'on n'a rien vu. */
const UNKNOWN = ['assault', 'apcs', 'tank', 'chopper', 'gturret']
/** Ce qui sort le plus souvent de chaque usine : la voir suffit pour s'y préparer. */
const TYPICAL: Record<string, string[]> = { camp: ['assault', 'bazoo'], vfac: ['tank', 'apcs'], aircraftfactory: ['chopper', 'jet'] }

export class Scout {
  private world: World
  private me: number
  /** unités et tourelles ennemies aperçues */
  private seen = new Map<number, Ent>()
  /** adversaire visé, choisi par l'armée ; -1 = aucun */
  rival = -1
  /** dernier coup d'œil dans sa base */
  looked = -Infinity

  constructor(world: World, me: number) {
    this.world = world
    this.me = me
  }

  update() {
    for (const [id, e] of this.seen) if (e.dead) this.seen.delete(id)
    for (const e of this.world.ents.values())
      if (e.owner >= 0 && !this.world.allied(e.owner, this.me) && (e.def.range || e.def.trains.length) && this.world.isSeen(e, this.me)) {
        this.seen.set(e.id, e)
        if (e.def.trains.length && e.owner === this.rival) this.looked = this.world.tick
      }
  }

  /** Forces mobiles connues d'un adversaire. */
  army(player = this.rival) { return [...this.seen.values()].filter(e => e.owner === player && e.def.kind !== 'building') }
  /** Tourelles connues près d'un point. */
  turrets(at: { x: number; y: number }, range: number) { return [...this.seen.values()].filter(e => e.def.kind === 'building' && e.def.range && hypot(e.x - at.x, e.y - at.y) < range) }

  /** L'ennemi, type par type : ce qu'on a vu, et ce que ses usines annoncent. */
  private forecast() {
    const foes: Record<string, number> = {}
    const add = (type: string, w: number) => { foes[type] = (foes[type] ?? 0) + w }
    for (const type of UNKNOWN) add(type, 3000)
    for (const e of this.seen.values()) {
      if (e.def.range) add(e.type, price(e.def))
      else for (const type of TYPICAL[e.type] ?? []) add(type, 6000)
    }
    return foes
  }

  /** Note des unités parmi `options` face à cet ennemi, la meilleure d'abord, en évitant l'armée d'un seul type. */
  rank(options: string[], own: Ent[], spareEnergy: boolean) {
    const foes = Object.entries(this.forecast()), sum = foes.reduce((s, [, w]) => s + w, 0), ours = own.reduce((s, e) => s + price(e.def), 1)
    return options.filter(t => DEFS[t].range).map(type => {
      const d = DEFS[type]
      let score = foes.reduce((s, [foe, w]) => s + (w / sum) * edge(type, foe), 0) * RESPONSE
      score -= 0.6 * Math.min(1, own.length / 12) * own.reduce((n, e) => n + (e.type === type ? price(e.def) : 0), 0) / ours
      return { type, score: score + (spareEnergy ? 0.25 * (d.cost[0] / d.cost[1]) : 0) }
    }).sort((a, b) => b.score - a.score)
  }
}
