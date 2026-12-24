// Conduite de l'armée : elle se rassemble, défend la base en bloc, attaque quand elle a l'avantage et se replie sinon.
import type { Sim } from '../sim/sim.ts'
import { HZ, type Ent } from '../sim/types.ts'
import { odds, total, type Scout } from './scout.ts'
import type { Level } from './levels.ts'
import { hypot } from '../util/math.ts'

export type Point = { x: number; y: number }
export const gap = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y)

/** Longueur d'une étape, rayon du groupe et rayon d'engagement, en cases. */
const LEG = 14
const GROUP = 8
const ENGAGE = 13
/** Part du groupe à réunir avant de repartir, et attente maximale. */
const GATHERED = 0.75
const PATIENCE = 15 * HZ
/** Un ennemi armé à cette distance d'un bâtiment menace la base. */
const ALARM = 11
/** Point de ralliement : à quelques cases du coffre, puis en travers de la carte quand l'armée tient le terrain. */
const FRONT = 13
const FORWARD = 0.36
/** Taille d'un raid, délai entre deux, et distance à sa base au-delà de laquelle un bâtiment ennemi est isolé. */
const RAIDERS = 5
const RAID_EVERY = 100 * HZ
const ISOLATED = 20
/** Un éclaireur part quand le dernier coup d'œil chez l'ennemi date d'autant. */
const STALE = 80 * HZ
const FIRST_WAVE = 45000
/** Valeur minimale d'une attaque lancée pour punir un ennemi sans défense. */
const PUNISH = 30000
/** Rapport de force sous lequel un assaut est abandonné, et celui qu'il faut pour en lancer un. */
const FLEE = 0.6
const CONFIDENT = 1.3
/** Avantage tel qu'on attaque sans attendre la vague complète. */
const OVERWHELMING = 2.5
const MAX_WAVE = 180000
/** Une armée battue attend au moins ce délai avant de repartir. */
const LICK_WOUNDS = 40 * HZ

/** Choix du rival : délai entre deux remises en question, mémoire d'une attaque subie, et poids en cases. */
const REVIEW = 60 * HZ
const GRUDGE = 120 * HZ
const REVENGE = 25
const WARY = 1 / 3000

/** Pas d'assaut avant ce délai : certaines cartes donnent une armée dès le départ. */
const TRUCE = 5 * 60 * HZ
/** Au-delà, l'armée placée par la carte est une garnison : elle tient ses positions, comme dans l'original. */
const GARRISON = 20

/** Un groupe en campagne : l'assaut principal ou un raid. */
interface Squad { ids: Set<number>; waitingSince: number; raid: boolean }
const squadOf = (units: Ent[], raid: boolean): Squad => ({ ids: new Set(units.map(e => e.id)), waitingSince: 0, raid })

export class Army {
  private sim: Sim; private me: number; private scout: Scout; private level: Level
  /** valeur à réunir pour la prochaine vague */
  private wave = FIRST_WAVE
  private main = squadOf([], false)
  private raid = squadOf([], true)
  private restUntil = 0
  private garrison = new Set<number>()
  private raidAt = 0
  private raidEvery = RAID_EVERY
  private spy = 0
  private spyAt = 0
  /** trajet de notre base à la sienne */
  private road: { from: number; to: number; points: Point[] } = { from: 0, to: 0, points: [] }
  private reviewAt = 0
  /** dernière attaque reçue de chaque joueur */
  private struck: number[] = []
  /** ennemis armés près de nos bâtiments, à la dernière mise à jour */
  threats: Ent[] = []
  /** tout ce qui reste à l'ennemi est hors d'atteinte à pied */
  stranded = false

  constructor(sim: Sim, me: number, scout: Scout, level: Level) {
    this.sim = sim; this.me = me; this.scout = scout; this.level = level
    const placed = this.mobile(sim.owned(me))
    if (placed.length > GARRISON) this.garrison = new Set(placed.map(e => e.id))
  }

  /** Ce que l'armée peut envoyer au combat. */
  mobile(mine: Ent[]) { return mine.filter(e => e.def.range && e.def.kind !== 'building' && !this.garrison.has(e.id)) }

  update(mine: Ent[], home: Ent | undefined) {
    const all = [...this.sim.ents.values()].filter(e => e.owner >= 0 && !this.sim.allied(e.owner, this.me))
    const visible = all.filter(e => e.def.range && this.sim.isSeen(e, this.me))
    const units = this.mobile(mine), buildings = mine.filter(e => e.def.kind === 'building')
    this.threats = visible.filter(f => buildings.some(b => this.sim.dist(f.x, f.y, b) < ALARM))
    for (const t of this.threats) this.struck[t.owner] = this.sim.tick
    this.pickRival(all, home)
    if (!units.length) return
    const foes = all.filter(e => e.owner === this.scout.rival) // les autres sont repoussés, pas pourchassés
    this.explore(units, foes, home)
    const members = (s: Squad) => units.filter(e => s.ids.has(e.id))
    const reserve = () => units.filter(e => !this.main.ids.has(e.id) && !this.raid.ids.has(e.id) && e.id !== this.spy)
    const post = this.post(home, foes, reserve()) ?? units[0]

    if (this.threats.length) {
      const turrets = buildings.filter(b => b.def.range && b.progress < 0 && this.threats.some(t => gap(t, b) < 9)), main = members(this.main)
      // La réserve ne suffit pas : l'assaut rentre, sauf s'il est déjà chez l'ennemi.
      if (main.length && odds([...reserve(), ...turrets], this.threats) < 1.2 && !this.arrived(main, foes, post)) this.main.ids.clear()
      if (odds([...reserve(), ...turrets], this.threats) < 1) this.raid.ids.clear()
      this.defend(reserve(), turrets, home ?? post, post)
    } else if (!this.assist(reserve(), visible)) {
      const here = reserve()
      this.gather(here, post)
      if (this.sim.tick > TRUCE && this.ready(here, members(this.main), foes, post)) for (const e of here) this.main.ids.add(e.id)
      else if (this.sim.tick > TRUCE) this.sendRaid(here, members(this.raid), foes)
    }
    for (const s of [this.main, this.raid]) {
      const group = members(s)
      s.ids = new Set(group.map(e => e.id))
      if (!group.length) continue
      const ground = group.filter(e => e.def.kind !== 'air'), reachable = ground.length ? this.reachable(this.leader(ground), foes) : foes
      if (s === this.main && ground.length) this.stranded = !!foes.length && !reachable.length
      // Les appareils finissent seuls ce que les troupes au sol ne peuvent pas atteindre.
      if (reachable.length) this.advance(s, group, reachable, visible, post)
      else if (ground.length < group.length) this.advance(s, group.filter(e => e.def.kind === 'air'), foes, visible, post)
    }
  }

  /** À plusieurs, un seul adversaire à la fois : proche, peu défendu, ou qui vient de nous attaquer. */
  private pickRival(all: Ent[], home: Ent | undefined) {
    const { sim, scout, me } = this, { players, tick } = sim
    if (players[scout.rival] && !players[scout.rival].out && (tick < this.reviewAt || this.main.ids.size)) return
    this.reviewAt = tick + REVIEW
    // Mesuré depuis toutes les bases de l'équipe : les coéquipiers visent ainsi le même.
    const ours = [...sim.ents.values()].filter(e => e.type === 'vault' && sim.allied(e.owner, me)), from = ours.length ? ours : home ? [home] : []
    let best = -1, bs = Infinity
    players.forEach((p, i) => {
      const base = all.find(e => e.owner === i && e.type === 'vault') ?? all.find(e => e.owner === i)
      if (!base) return
      const far = from.reduce((s, e) => s + gap(e, base), 0) / (from.length || 1)
      // À égalité, chacun son voisin suivant : tous ne tombent pas sur le même joueur.
      const score = far + total(scout.army(i)) * WARY + ((i - me + players.length) % players.length) - (tick - (this.struck[i] ?? -Infinity) < GRUDGE ? REVENGE : 0)
      if (score < bs) { bs = score; best = i }
    })
    if (best !== scout.rival) scout.looked = -Infinity
    scout.rival = best
  }

  /** Un allié attaqué reçoit la réserve, si elle suffit. */
  private assist(reserve: Ent[], visible: Ent[]) {
    const { sim, me } = this, bases = [...sim.ents.values()].filter(e => e.owner !== me && e.def.kind === 'building' && sim.allied(e.owner, me))
    const danger = visible.filter(f => f.def.kind !== 'building' && bases.some(b => sim.dist(f.x, f.y, b) < ALARM))
    if (!danger.length || !reserve.length || odds(reserve, danger) < 0.8) return false
    const lead = this.leader(reserve)
    this.steer(reserve, danger.reduce((a, b) => (gap(b, lead) < gap(a, lead) ? b : a)))
    return true
  }

  /** Un soldat bon marché va voir ce que l'ennemi construit : tout le reste en dépend. */
  private explore(units: Ent[], foes: Ent[], home: Ent | undefined) {
    const base = foes.find(e => e.type === 'vault') ?? foes.find(e => e.def.kind === 'building'), { tick } = this.sim
    const spy = units.find(e => e.id === this.spy)
    if (spy && base) {
      if (gap(spy, base) < 9 || !spy.orders.length) { this.spy = 0; this.spyAt = tick + STALE } // vu : il rentre avec la réserve
      return
    }
    if (this.spy) { this.spy = 0; this.spyAt = tick + STALE }
    if (!this.level.raids || !base || !home || units.length < 2 || tick < this.spyAt || tick - this.scout.looked < STALE) return
    const cheap = units.filter(e => !this.main.ids.has(e.id) && !this.raid.ids.has(e.id)).sort((a, b) => a.def.cost[1] - b.def.cost[1])[0]
    if (!cheap || cheap.def.cost[1] > 1000) return
    this.spy = cheap.id
    this.send([cheap], base, 'move')
  }

  /** L'ennemi s'étale sans se défendre : quand la réserve est large, un petit groupe rapide frappe ses bâtiments isolés. */
  private sendRaid(reserve: Ent[], raiders: Ent[], foes: Ent[]) {
    if (!this.level.raids || raiders.length || this.sim.tick < this.raidAt || reserve.length < RAIDERS * 3) return
    const base = foes.find(e => e.type === 'vault')
    if (base && !foes.some(e => e.def.kind === 'building' && !e.def.range && gap(e, base) > ISOLATED && !this.scout.turrets(e, 9).length)) return
    const speed = (e: Ent) => (e.def.kind === 'air' ? 10 : 0) + e.def.speed + (e.type === 'buggy' ? 5 : 0)
    this.raid = squadOf([...reserve].sort((a, b) => speed(b) - speed(a)).slice(0, RAIDERS), true)
    // Chaque raid repoussé espace les suivants (voir retreat).
    this.raidAt = this.sim.tick + this.raidEvery
  }

  private send(units: Ent[], at: Point, t: 'amove' | 'move' = 'amove') {
    if (units.length) this.sim.order(units.map(e => e.id), { t, x: at.x, y: at.y })
  }

  /** N'interrompt ni un combat, ni une marche déjà dirigée vers ce point. */
  private steer(units: Ent[], at: Point) {
    this.send(units.filter(e => {
      const o = e.orders[0]
      return !e.auto && e.phase < 0 && !(o?.t === 'amove' && gap(o, at) < 5)
    }), at)
  }

  private reachable(from: Ent, foes: Ent[]) {
    const { sim } = this, at = sim.freeNear(from.x | 0, from.y | 0), zone = at ? sim.region(...at) : 0
    return foes.filter(f => f.def.kind === 'air' || (f.def.kind === 'building' ? sim.touches(f.tx, f.ty, f.def.size, zone) : sim.region(f.x | 0, f.y | 0) === zone))
  }

  private arrived(squad: Ent[], foes: Ent[], post: Point) {
    const lead = this.leader(squad), target = this.target(lead, foes, false)
    return !!target && gap(lead, target) < gap(lead, post)
  }

  private defend(units: Ent[], turrets: Ent[], home: Point, post: Point) {
    if (!units.length) return
    const near = this.threats.reduce((a, b) => (gap(b, home) < gap(a, home) ? b : a))
    // Trop faible pour sortir : on attend au ralliement, sous le feu de tout ce qui sort des usines.
    if (odds([...units, ...turrets], this.threats) < 0.5 && gap(near, home) > 16) { this.gather(units, post); return }
    this.steer(units, near)
  }

  private gather(units: Ent[], post: Point) {
    this.steer(units.filter(e => gap(e, post) > 7 && !(e.orders[0]?.t === 'move')), post)
  }

  private ready(reserve: Ent[], squad: Ent[], foes: Ent[], post: Point) {
    const here = reserve.filter(e => gap(e, post) < 14)
    if (!here.length || this.sim.tick < this.restUntil) return false
    // Des renforts ne partent rejoindre l'assaut qu'en nombre.
    if (squad.length) return total(here) > Math.max(this.wave * 0.4, total(squad) * 0.3)
    if (reserve.length >= this.level.army * 0.9) return true
    const target = this.target(this.leader(here), foes, false), known = this.scout.army(), fresh = this.sim.tick - this.scout.looked < STALE
    const chance = odds(here, [...known, ...(target ? this.scout.turrets(target, 9) : [])]), size = total(here)
    if (size > this.wave) return chance > CONFIDENT
    // Pas besoin d'une grande vague contre un ennemi qu'on vient de voir sans armée.
    return chance > OVERWHELMING && size > (fresh ? PUNISH : this.wave * 0.5)
  }

  /** L'ennemi connu pèse-t-il plus lourd que nous ? */
  outgunned(mine: Ent[]) {
    const known = this.scout.army()
    return known.length > 0 && odds(mine.filter(e => e.def.kind !== 'building'), known) < 0.8
  }

  private advance(plan: Squad, squad: Ent[], foes: Ent[], visible: Ent[], post: Point) {
    const lead = this.leader(squad), group = squad.filter(e => gap(e, lead) < GROUP + 3)
    const close = visible.filter(e => gap(e, lead) < ENGAGE && (e.def.kind !== 'building' || gap(e, lead) < 9))
    if (close.length && odds(group, close) < FLEE) { this.retreat(plan, squad, post); return }
    const armed = close.filter(e => e.progress < 0)
    if (armed.length) { // tout le groupe sur le même adversaire
      plan.waitingSince = this.sim.tick
      this.steer(squad, armed.reduce((a, b) => (gap(b, lead) < gap(a, lead) ? b : a)))
      return
    }
    const idle = squad.filter(e => !e.orders.length && !e.auto)
    if (!idle.length) { plan.waitingSince = this.sim.tick; return }
    const target = this.target(lead, foes, plan.raid)
    if (!target) return
    const near = squad.filter(e => gap(e, lead) < GROUP)
    if (near.length < squad.length * GATHERED && this.sim.tick - plan.waitingSince < PATIENCE) {
      this.steer(squad.filter(e => gap(e, lead) >= GROUP), lead)
      return
    }
    plan.waitingSince = this.sim.tick
    this.send(squad.filter(e => !e.auto), this.nextStop(lead, target))
  }

  /** L'unité au sol la plus centrale du groupe ; les avions suivent. */
  private leader(squad: Ent[]) {
    const ground = squad.filter(e => e.def.kind !== 'air'), from = ground.length ? ground : squad
    const x = from.reduce((s, e) => s + e.x, 0) / from.length, y = from.reduce((s, e) => s + e.y, 0) / from.length
    return from.reduce((a, b) => (gap(b, { x, y }) < gap(a, { x, y }) ? b : a))
  }

  /** Les survivants rentrent, et la vague suivante sera plus forte. */
  private retreat(plan: Squad, squad: Ent[], post: Point) {
    if (plan.raid) this.raidEvery = Math.min(RAID_EVERY * 4, this.raidEvery * 1.6)
    else {
      this.wave = Math.min(MAX_WAVE, Math.max(this.wave, total(squad)) * 1.25)
      this.restUntil = this.sim.tick + LICK_WOUNDS
    }
    plan.ids.clear()
    this.send(squad, post, 'move')
  }

  /** Le bâtiment le plus proche, de préférence l'économie, et loin des tourelles ; un raid vise ce qui est isolé. */
  private target(lead: Ent, foes: Ent[], raid: boolean) {
    const turrets = foes.filter(e => e.def.kind === 'building' && e.def.range), base = foes.find(e => e.type === 'vault')
    const cost = (e: Ent) => {
      const economy = !!(e.def.produces[0] || e.def.produces[1]), risk = turrets.filter(t => gap(t, e) < 7).length
      if (raid) return gap(e, lead) * 0.5 - (base ? gap(e, base) : 0) + risk * 15 + (economy || e.def.worker ? 0 : 40)
      return gap(e, lead) + (e.def.kind === 'building' ? 0 : 15) + risk * 4 - (economy ? 8 : 0)
    }
    let best: Ent | undefined, bc = Infinity
    for (const e of foes) { const c = cost(e); if (c < bc) { bc = c; best = e } }
    return best
  }

  /** Point du trajet situé une étape plus loin, ou la cible si elle est à portée d'étape. */
  private nextStop(lead: Ent, target: Ent) {
    return gap(lead, target) < LEG ? target : along(this.route(lead, target, lead.def.kind === 'air'), LEG)
  }

  /** Où la réserve attend : près de la base, puis en avant dès qu'elle peut tenir le terrain. */
  private post(home: Ent | undefined, foes: Ent[], reserve: Ent[]): Point | undefined {
    if (!home) return
    const door = { x: home.x, y: home.ty + home.def.size[1] + 0.5 }, foe = foes.find(e => e.type === 'vault') ?? foes[0]
    if (!foe) return door
    if (this.road.from !== home.id || this.road.to !== foe.owner) this.road = { from: home.id, to: foe.owner, points: this.route(door, foe, false) }
    const known = this.scout.army(), strong = reserve.length >= 6 && total(reserve) > this.wave * 0.35 && (!known.length || odds(reserve, known) > 0.9)
    return along(this.road.points, strong ? Math.max(FRONT, length(this.road.points) * FORWARD) : FRONT)
  }

  private route(from: Point, to: Point, air: boolean): Point[] {
    const flat = air ? [to.x, to.y] : this.sim.paths.find(from, to.x, to.y, 1, 0, 0), points = [{ x: from.x, y: from.y }]
    for (let i = 0; i < flat.length; i += 2) points.push({ x: flat[i], y: flat[i + 1] })
    return points
  }
}

const length = (points: Point[]) => points.reduce((s, p, i) => s + (i ? gap(p, points[i - 1]) : 0), 0)

/** Point à `left` cases du départ. */
function along(points: Point[], left: number): Point {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = gap(a, b)
    if (d >= left) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d }
    left -= d
  }
  return points[points.length - 1]
}
