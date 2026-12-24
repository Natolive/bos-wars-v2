// Joueur automatique : développe son économie, bâtit, entraîne ce qui bat l'ennemi, et confie les combats à l'armée.
import { DEFS } from '../data/units.ts'
import { nearestResource } from '../sim/behavior.ts'
import { plannedBuilds } from '../sim/orders.ts'
import type { Sim } from '../sim/sim.ts'
import { HZ, type Ent } from '../sim/types.ts'
import { Army, gap, type Point } from './army.ts'
import { findSite } from './placement.ts'
import { Scout } from './scout.ts'
import { LEVELS, type Level } from './levels.ts'

/** Énergie visée pour une unité de magma : le rapport moyen des coûts. */
const RATIO = 2.3
/** Dépense possible en plus du revenu, par seconde, tant qu'il reste du stock (voir updateEconomy). */
const DRAW = 50
/** Un endroit où l'on vient de perdre un ouvrier ou une pompe est évité pendant ce délai. */
const DANGER = 75 * HZ
/** Distance au coffre à partir de laquelle une pompe mérite sa tourelle. */
const OUTPOST = 20
const DANGER_RANGE = 9
/** Revenu d'énergie à atteindre avant la première usine. */
const BOOM = 170
const RETRY = 45 * HZ
/** Ouverture : la plus solide contre tous les styles essayés, faute de savoir encore ce que fait l'ennemi. */
const OPENING = ['camp', 'vfac', 'camp']
const FACTORIES = ['vfac', 'aircraftfactory', 'camp']
/** Ce qu'une usine consomme vraiment par seconde, selon les unités qu'elle sort le plus. */
const APPETITE: Record<string, [number, number]> = { vfac: [60, 28], aircraftfactory: [60, 25], camp: [40, 11] }
/** Pompes en cours d'installation au même moment. */
const MAX_CLAIMS = 3
/** Revenu de magma sous lequel on n'entraîne rien : tout va aux pompes. */
const LIFELINE = 12

interface Wish { type: string; near?: Ent }

export class AI {
  sim: Sim; me: number
  /** 5 = facile, 3 = normal, 1 = difficile (valeurs d'origine) */
  difficulty: number
  private level: Level
  /** moment de réflexion, tiré au sort : sans lui, toutes les parties d'une carte commenceraient à l'identique */
  private phase: number
  private scout: Scout
  private army: Army
  /** bras que le revenu permet encore d'occuper à bâtir */
  private room = 0
  /** attaqué, ou dominé par l'armée qu'on a vue */
  private pressed = false
  private failed = new Map<string, number>()
  private exposed: Ent[] = []
  private dangers: (Point & { until: number })[] = []

  constructor(sim: Sim, me: number, difficulty: number) {
    this.sim = sim; this.me = me; this.difficulty = difficulty
    this.level = LEVELS[difficulty] ?? LEVELS[3]
    this.phase = Math.floor(sim.rand() * HZ * this.level.think)
    this.scout = new Scout(sim, me)
    this.army = new Army(sim, me, this.scout, this.level)
  }

  /** À appeler à chaque cycle ; ne réfléchit qu'une fois par seconde au plus. */
  update() {
    if (this.sim.tick % (HZ * this.level.think) !== this.phase) return
    const mine = this.sim.owned(this.me), home = mine.find(e => e.type === 'vault') ?? mine.find(e => e.def.kind === 'building')
    this.scout.update()
    this.remember(mine)
    this.army.update(mine, home)
    this.pressed = this.army.threats.length > 0 || this.army.outgunned(mine)
    this.shelter(mine, home)
    this.salvage(mine)
    this.build(mine, home)
    this.train(mine)
    this.employ(mine)
  }

  /** L'énergie déborde alors que le magma manque. */
  private get spare() { const { stored, cap } = this.player; return stored[0] > cap[0] * 0.5 && stored[1] < cap[1] * 0.2 }
  /** Trop pauvre pour entraîner ou bâtir des usines sans s'étouffer. */
  private get economyFirst() { return !this.army.threats.length && this.player.prod[0] < BOOM * 0.6 }
  private get player() { return this.sim.players[this.me] }

  /** Note les endroits où un ouvrier ou une pompe vient de tomber. */
  private remember(mine: Ent[]) {
    const { tick } = this.sim
    this.dangers = this.dangers.filter(d => d.until > tick)
    for (const e of this.exposed) if (e.dead && tick - e.lastHit < 5 * HZ) this.dangers.push({ x: e.x, y: e.y, until: tick + DANGER })
    this.exposed = mine.filter(e => e.def.worker || e.type === 'magmapump')
  }

  private safe(at: Point) { return !this.dangers.some(d => gap(d, at) < DANGER_RANGE) && !this.army.threats.some(t => gap(t, at) < DANGER_RANGE) }

  /** Un ouvrier pris pour cible loin de la base se replie. */
  private shelter(mine: Ent[], home: Ent | undefined) {
    if (!home) return
    const hurt = mine.filter(e => e.def.worker && this.sim.tick - e.lastHit < 2 * HZ && gap(e, home) > 9)
    this.sim.order(hurt.map(e => e.id), { t: 'move', x: home.x, y: home.ty + home.def.size[1] + 1 })
  }

  /** Plus d'énergie ni en caisse ni en vue : une partie des ouvriers quitte les chantiers, à l'arrêt de toute façon, pour récolter. */
  private salvage(mine: Ent[]) {
    if (this.player.prod[0] > 0 || this.player.stored[0] > 300 * HZ) return
    const crew = mine.filter(e => e.def.worker && !e.orders.some(o => o.t === 'harvest'))
    for (const e of crew.slice(0, Math.ceil(crew.length / 2))) {
      const g = nearestResource(this.sim, e, 45, 0, true)
      if (g) this.sim.order([e.id], { t: 'harvest', id: g.id })
    }
  }

  /** Bâtiments souhaités, du plus au moins urgent, compte tenu de ceux déjà lancés. */
  private wishes(mine: Ent[], home: Ent | undefined): Wish[] {
    const { stored, cap, prod } = this.player, { level } = this
    const plans = plannedBuilds(this.sim, this.me)
    const count = (type: string) => mine.filter(e => e.type === type).length + plans.filter(p => p.type === type).length
    const expected = (r: 0 | 1) => mine.reduce((s, e) => s + e.def.produces[r] * e.efficiency, 0) + plans.reduce((s, p) => s + DEFS[p.type].produces[r], 0)
    const energy = expected(0), magma = expected(1), out: Wish[] = []
    if (!count('vault')) out.push({ type: 'vault' })

    const made = FACTORIES.map(count).reduce((a, b) => a + b, 0)
    // Une pompe se rembourse en une minute et tient le terrain : jamais de point chaud libre à portée.
    const pumping = plans.filter(p => p.type === 'magmapump').length + mine.filter(e => e.type === 'magmapump' && e.progress >= 0).length
    const power: Wish[] = energy < level.income && energy < Math.max(magma, prod[1], 20) * 3.2 && !(made && stored[0] > cap[0] * 0.85) ? [{ type: this.failed.has('nukepowerplant') ? 'powerplant' : 'nukepowerplant' }] : [] // la petite se glisse où la grande ne tient pas
    const pump: Wish[] = pumping < MAX_CLAIMS && magma < level.income / RATIO ? [{ type: 'magmapump' }] : []
    const economy = magma * RATIO < energy ? [...pump, ...power] : [...power, ...pump]

    const next = this.nextFactory(mine, made, count)
    const pending = plans.filter(p => FACTORIES.includes(p.type)).length + mine.filter(e => e.progress >= 0 && FACTORIES.includes(e.type)).length
    const rich = stored[0] > cap[0] * 0.6 && stored[1] > cap[1] * 0.6
    const fed = ([0, 1] as const).every(r => prod[r] > FACTORIES.reduce((s, t) => s + count(t) * APPETITE[t][r], APPETITE[next][r]))
    const factory = made < level.factories + (this.army.stranded ? 1 : 0) && pending < (rich ? 3 : stored[1] > cap[1] * 0.4 ? 2 : 1) && (made ? fed || rich : prod[0] >= BOOM || this.pressed)
    if (factory && !(made && this.economyFirst)) out.push({ type: next }, ...economy)
    else out.push(...economy)

    // Avant-postes : chaque pompe éloignée finit gardée, les plus exposées d'abord.
    const turrets = count('gturret') + count('biggunturret')
    if (made && home && stored[0] > cap[0] * 0.3 && turrets < level.turrets * (this.pressed ? 1.5 : 1)) {
      const guarded = (at: Point) => mine.some(t => t.def.kind === 'building' && t.def.range && gap(t, at) < 9)
        || plans.some(p => DEFS[p.type].range && gap({ x: p.tx, y: p.ty }, at) < 9)
      const bare = mine.filter(e => e.type === 'magmapump' && gap(e, home) > OUTPOST && !guarded(e) && this.safe(e))
        .sort((a, b) => gap(b, home) - gap(a, home))[0]
      const type = rich ? 'biggunturret' : 'gturret'
      // Un avant-poste passe avant le reste s'il n'y en a aucun en chantier : sans lui, le terrain pris est vite perdu.
      const digging = plans.some(p => DEFS[p.type].range) || mine.some(e => e.progress >= 0 && e.def.range)
      if (bare && !digging && made > 1) out.unshift({ type, near: bare })
      else if (bare) out.push({ type, near: bare })
      else if (this.pressed && !digging) out.unshift({ type }) // dominé : on tient derrière des tourelles
      else if (stored[0] > cap[0] * 0.7) out.push({ type })
    }
    return out
  }

  /** Un camp et une usine d'abord ; ensuite celle dont la meilleure unité répond le mieux à l'ennemi. */
  private nextFactory(mine: Ent[], made: number, count: (type: string) => number) {
    if (this.army.stranded && !count('aircraftfactory')) return 'aircraftfactory'
    if (made < OPENING.length) return OPENING[made]
    if (this.spare) return 'camp'
    const units = mine.filter(e => e.def.range && e.def.kind !== 'building')
    const score = (type: string) => this.scout.rank(DEFS[type].trains, units, false)[0].score - (0.8 * count(type)) / made
    return FACTORIES.reduce((a, b) => (score(b) > score(a) ? b : a))
  }

  /** Peut-on aller poser une pompe ici ? */
  private claimable(spot: Ent, home: Ent | undefined, foes: Ent[], friends: Ent[]) {
    return this.safe(spot) && (!home || foes.every(f => f.type !== 'vault' || gap(spot, home) < gap(spot, f) * this.level.reach))
      && (!home || friends.every(f => gap(spot, home) <= gap(spot, f))) // le terrain d'un allié lui revient
      && !foes.some(f => f.def.kind === 'building' && f.def.range && gap(f, spot) < 10)
  }

  /** Un ouvrier coincé dans une poche du terrain ne peut rien bâtir pour la base. */
  private linked(e: Ent, home: Ent) {
    const at = this.sim.freeNear(e.x | 0, e.y | 0)
    return !!at && this.sim.touches(home.tx, home.ty, home.def.size, this.sim.region(...at))
  }

  private build(mine: Ent[], home: Ent | undefined) {
    const { tick } = this.sim
    for (const [type, until] of this.failed) if (until < tick) this.failed.delete(type)
    const engineers = mine.filter(e => e.type === 'engineer'), others = [...this.sim.ents.values()].filter(e => e.owner >= 0 && e.owner !== this.me)
    const foes = others.filter(e => !this.sim.allied(e.owner, this.me)), friends = others.filter(e => e.type === 'vault' && !foes.includes(e))
    const free = engineers.filter(e => !e.orders.some(o => o.t === 'build' || o.t === 'repair' || o.t === 'move') && (!home || this.linked(e, home)))
    let busy = engineers.filter(e => e.orders.some(o => o.t === 'build' || (o.t === 'repair' && (this.sim.get(o.id)?.progress ?? -1) >= 0))).length
    const { prod, stored } = this.player, producing = mine.some(e => FACTORIES.includes(e.type))
    // Au-delà de ce que le revenu alimente, mieux vaut récolter que d'ouvrir un chantier de plus.
    const affordable = Math.max(1, Math.min(producing ? Math.ceil(engineers.length * 0.6) : engineers.length, Math.round((prod[0] + Math.min(stored[0], DRAW)) / 40)))
    while (free.length && busy < affordable) {
      const wish = this.wishes(mine, home).find(w => !this.failed.has(w.type)) // chaque chantier ouvert change les besoins
      if (!wish) break
      const { type, near } = wish
      const at = findSite(this.sim, this.me, type, free[0], mine, { near, allowed: spot => this.claimable(spot, home, foes, friends) })
      if (!at) { this.failed.set(type, tick + RETRY); continue }
      const hands = Math.min(DEFS[type].cost[0] > 3000 ? 3 : 1, affordable - busy)
      const crew = free.sort((a, b) => gap(a, { x: at[0], y: at[1] }) - gap(b, { x: at[0], y: at[1] })).splice(0, hands)
      busy += crew.length
      this.sim.order(crew.map(c => c.id), { t: 'build', type, tx: at[0], ty: at[1] })
    }
    this.room = affordable - busy
  }

  private train(mine: Ent[]) {
    const { level } = this
    const { prod, stored } = this.player
    if (prod[1] < LIFELINE && stored[1] < 1200 * HZ && !this.army.threats.length) {
      if (stored[1] < HZ * 100) for (const b of mine) while (b.queue.length) this.sim.cancelTrain(b.id, b.queue.length - 1)
      return
    }
    const ready = mine.filter(b => b.def.trains.length && b.progress < 0 && b.queue.length < 1)
    const engineers = mine.filter(e => e.type === 'engineer').length + mine.reduce((n, b) => n + b.queue.filter(q => q === 'engineer').length, 0)
    const { cap } = this.player, full = stored[0] > cap[0] * 0.8 && stored[1] > cap[1] * 0.8 // des stocks pleins : il manque des bras
    const wanted = Math.min(level.engineers, 5 + Math.floor(prod[0] / 80) + (full ? 4 : 0))
    if (engineers < wanted) {
      const b = ready.find(b => b.type === 'vault') ?? (engineers < 2 ? ready.find(b => b.def.trains.includes('engineer')) : undefined)
      if (b) this.sim.train(b.id, 'engineer')
    }
    const units = this.army.mobile(mine)
    // Il ne reste que des ennemis hors d'atteinte à pied : seuls des appareils peuvent finir le travail.
    const { stranded } = this.army
    if (units.length >= level.army + (stranded ? 6 : 0) || this.economyFirst) return
    for (const b of ready) {
      if (b.queue.length || (stranded && b.type !== 'aircraftfactory')) continue
      const best = this.scout.rank(b.def.trains, units, this.spare)[0]
      if (best) this.sim.train(b.id, best.type)
    }
  }

  /** Récolte-t-il une ressource dont on déborde, pendant que l'autre manque ? */
  private wasted(e: Ent) {
    const o = e.orders[0], g = o.t === 'harvest' ? this.sim.get(o.id) : undefined, { stored, cap } = this.player
    if (!g || g.owner >= 0) return false
    if (this.player.prod[1] < LIFELINE && !g.held[1]) return stored[1] < HZ * 300
    const r = g.held[0] ? 0 : 1
    return stored[r] > cap[r] * 0.8 && stored[1 - r] < cap[1 - r] * 0.4
  }

  /** Les ouvriers inoccupés aident aux chantiers, réparent, puis récoltent ce qui manque le plus. */
  private employ(mine: Ent[]) {
    const p = this.player
    const works = mine.filter(b => b.progress >= 0 || (b.hp < b.def.hp && b.def.kind !== 'infantry' && !b.orders.length)).filter(b => this.safe(b))
    let { room } = this
    for (const e of mine) {
      if (!e.def.worker || (e.orders.length && !this.wasted(e))) continue
      const site = e.type === 'engineer' && room > 0 && works.filter(b => gap(b, e) < 30).sort((a, b) => +(b.progress >= 0) - +(a.progress >= 0) || gap(a, e) - gap(b, e))[0]
      if (site) { room--; this.sim.order([e.id], { t: 'repair', id: site.id }); continue }
      const res = p.prod[1] < LIFELINE ? 1 : p.stored[1] / (p.cap[1] || 1) <= p.stored[0] / (p.cap[0] || 1) ? 1 : 0
      const g = nearestResource(this.sim, e, 45, res, true) ?? nearestResource(this.sim, e, 45, -1, true)
      if (g && this.safe(g)) this.sim.order([e.id], { t: 'harvest', id: g.id })
    }
  }

}
