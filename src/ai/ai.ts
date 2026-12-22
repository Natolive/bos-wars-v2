// Joueur automatique : suit un plan, puis gère production, ouvriers, défense et assauts.
import { DEFS } from '../data/units.ts'
import { nearestResource } from '../sim/behavior.ts'
import type { Sim } from '../sim/sim.ts'
import { HZ, isHotspot, type Ent } from '../sim/types.ts'
import { Assault } from './assault.ts'
import { findSite } from './placement.ts'
import { Scout } from './scout.ts'
import { OPENING, SCRIPTS, type Army, type Step, type Strategy } from './scripts.ts'

/** Au-delà, l'armée coûte plus à déplacer qu'elle ne rapporte. */
const MAX_ARMY = 45
const MAX_FACTORIES = 5
const MAX_TURRETS = 6

export class AI {
  sim: Sim; me: number; script: Step[]
  /** 5 = facile, 3 = normal, 1 = difficile (valeurs d'origine) */
  difficulty: number
  pos = 0
  private want: Army = {}
  private guard: Army = {}
  private force: Army = {}
  private assault: Assault
  private scout: Scout
  /** en facile, l'IA s'en tient à son plan */
  private clever: boolean
  private sleepUntil = 0
  private waited = 0
  private failed = new Map<string, number>()

  constructor(sim: Sim, me: number, strategy: Strategy, difficulty: number) {
    this.sim = sim; this.me = me; this.script = SCRIPTS[strategy]; this.difficulty = difficulty
    this.clever = difficulty < 5; this.assault = new Assault(sim, me, this.clever); this.scout = new Scout(sim, me)
    for (const e of sim.owned(me)) if (e.type === 'engineer') this.want.engineer = (this.want.engineer ?? 0) + 1
  }

  /** À appeler à chaque cycle ; ne réfléchit qu'une fois par seconde. */
  update() {
    if (this.sim.tick % HZ !== 7) return
    const mine = this.sim.owned(this.me)
    this.scout.update()
    this.runScript(mine)
    this.produce(mine)
    if (this.clever) this.invest(mine)
    this.workers(mine)
    this.defend(mine)
    this.assault.update(mine)
  }

  private count(mine: Ent[], type: string, ready = false) {
    return mine.filter(e => e.type === type && (!ready || e.progress < 0)).length
  }

  private runScript(mine: Ent[]) {
    for (let guard = 0; guard < 20; guard++) {
      if (this.pos >= this.script.length) this.pos = this.script.findIndex(s => s[0] === 'loop')
      const s = this.script[this.pos]
      if (s[0] === 'need') this.want[s[1]] = Math.max(this.want[s[1]] ?? 0, this.scripted(s[1]))
      else if (s[0] === 'set') this.want[s[1]] = Math.max(this.want[s[1]] ?? 0, s[2])
      else if (s[0] === 'wait') { if (!this.count(mine, s[1], true) && !this.impossible(s[1]) && ++this.waited < 240) return }
      else if (s[0] === 'guard') this.guard = s[1]
      else if (s[0] === 'force') { this.force = s[1]; this.waited = 0 }
      else if (s[0] === 'waitforce') {
        const free = this.army(mine)
        const ok = Object.entries(this.force).every(([t, n]) => free.filter(e => e.type === t).length >= n + (this.guard[t] ?? 0))
        // Au bout de 5 minutes on part avec ce qu'on a, plutôt que de rester bloqué.
        if (!ok && !(++this.waited > 300 && free.length >= 4)) return
      } else if (s[0] === 'sleep') {
        if (!this.sleepUntil) this.sleepUntil = this.sim.tick + s[1] * this.difficulty
        if (this.sim.tick < this.sleepUntil) return
        this.sleepUntil = 0
      } else if (s[0] === 'attack') {
        const keep = { ...this.guard }
        for (const e of this.army(mine)) if (keep[e.type] > 0) keep[e.type]--; else this.assault.add(e.id)
        this.force = {}
      }
      if (s[0] !== 'force' && s[0] !== 'waitforce') this.waited = 0
      this.pos++
    }
  }

  /** Nombre cumulé demandé par le script jusqu'ici. */
  private scripted(type: string) {
    return this.script.slice(0, this.pos + 1).filter(s => s[0] === 'need' && s[1] === type).length
  }

  private army(mine: Ent[]) { return mine.filter(e => e.def.range && e.def.kind !== 'building' && !this.assault.has(e.id)) }
  private impossible(type: string) { return (this.failed.get(type) ?? 0) > this.sim.tick }

  private produce(mine: Ent[]) {
    const engineers = mine.filter(e => e.type === 'engineer')
    const p = this.sim.players[this.me]
    // Énergie saturée : on étend l'économie, sinon les grandes armées n'arrivent jamais.
    const want: Army = { ...this.want }
    if (p.want[0] > p.prod[0] * 1.3 && p.stored[0] < p.cap[0] * 0.5) want.powerplant = Math.max(want.powerplant ?? 0, this.count(mine, 'powerplant') + 1)
    if (p.want[1] > p.prod[1] * 1.3) want.magmapump = Math.max(want.magmapump ?? 0, this.count(mine, 'magmapump') + 1)
    // À sec de magma, on ne lance que des pompes : une pompe se rembourse en 80 s.
    const saving = this.clever && p.stored[1] < p.cap[1] * 0.1 && this.freeHotspot(mine) && !mine.some(e => this.sim.tick - e.lastHit < 20 * HZ)
    const planned = new Set(engineers.flatMap(e => e.orders.map(o => o.t === 'build' ? o.type : '')))
    let sites = mine.filter(e => e.progress >= 0).length + [...planned].filter(Boolean).length
    for (const [type, n] of Object.entries(want)) {
      if (DEFS[type].kind !== 'building' || sites >= Math.max(1, engineers.length - 1)) continue
      if ((saving && type !== 'magmapump' && type !== 'powerplant') || this.count(mine, type) >= n || planned.has(type) || this.impossible(type)) continue
      const e = engineers.find(e => !e.orders.some(o => o.t === 'build' || o.t === 'repair'))
      if (!e) break
      const at = findSite(this.sim, this.me, type, e, mine)
      if (at) { this.sim.order([e.id], { t: 'build', type, tx: at[0], ty: at[1] }); sites++ }
      else this.failed.set(type, this.sim.tick + 60 * HZ)
    }
    // Entraînement
    const units: Army = { engineer: want.engineer ?? 0 }
    for (const a of [this.guard, this.force]) for (const [t, n] of Object.entries(a)) units[t] = (units[t] ?? 0) + n
    for (const [type, n] of Object.entries(units)) {
      const have = mine.filter(e => e.type === type && !this.assault.has(e.id)).length + mine.reduce((s, b) => s + b.queue.filter(q => q === type).length, 0)
      if (have >= n || (saving && type !== 'engineer')) continue
      const makers = mine.filter(b => b.progress < 0 && b.def.trains.includes(type))
      if (!makers.length) {
        if (type !== 'engineer') this.want[DEFS.camp.trains.includes(type) ? 'camp' : 'vfac'] ||= 1
        continue
      }
      const b = makers.sort((a, b) => a.queue.length - b.queue.length)[0]
      if (b.queue.length < 1) this.sim.train(b.id, type)
    }
  }

  /** L'économie d'abord, puis les ressources en trop : ingénieurs, unités adaptées à l'ennemi, usines. */
  private invest(mine: Ent[]) {
    if (this.pos < OPENING.length) return
    const { stored, cap, prod } = this.sim.players[this.me], count = (type: string) => this.count(mine, type)
    if (this.freeHotspot(mine)) this.want.magmapump = count('magmapump') + 1
    if (prod[0] < prod[1] * 2.2 && stored[0] < cap[0] * 0.6) this.want.powerplant = Math.max(this.want.powerplant ?? 0, count('powerplant') + 1)
    const buildings = mine.filter(e => e.def.kind === 'building')
    // L'énergie déborde souvent avant le magma : les tourelles n'en demandent presque pas.
    if (stored[0] > cap[0] * 0.8) this.want.gturret = Math.max(this.want.gturret ?? 0, Math.min(MAX_TURRETS, count('gturret') + 1, Math.floor(buildings.length / 4)))
    if (stored[0] < cap[0] * 0.5 || stored[1] < cap[1] * 0.5) return

    this.want.engineer = Math.max(this.want.engineer ?? 0, Math.min(6, 1 + Math.floor(buildings.length / 3)))
    if (mine.filter(e => e.def.range && e.def.kind !== 'building').length >= MAX_ARMY) return
    const makers = buildings.filter(b => b.type === 'camp' || b.type === 'vfac'), idle = makers.filter(b => b.progress < 0 && !b.queue.length)
    for (const b of idle) this.sim.train(b.id, this.scout.counter(b.def.trains))
    // Pas plus d'usines que le revenu n'en alimente.
    if (idle.length || makers.length >= MAX_FACTORIES || makers.reduce((n, b) => n + b.def.rate[1], 0) > prod[1]) return
    const type = count('vfac') <= count('camp') ? 'vfac' : 'camp'
    this.want[type] = Math.max(this.want[type] ?? 0, count(type) + 1)
  }

  /** Reste-t-il un point chaud libre dans notre moitié de carte ? */
  private freeHotspot(mine: Ent[]) {
    const all = [...this.sim.ents.values()], home = mine.find(e => e.type === 'vault'), foe = all.find(e => e.type === 'vault' && e.owner === 1 - this.me)
    return !!home && all.some(e => isHotspot(e.type) && (!foe || Math.hypot(e.x - home.x, e.y - home.y) < Math.hypot(e.x - foe.x, e.y - foe.y)))
  }

  private workers(mine: Ent[]) {
    this.shelter(mine)
    const p = this.sim.players[this.me]
    for (const e of mine) {
      if (!e.def.worker || e.orders.length) continue
      const site = e.type === 'engineer' && mine.find(b => b.progress >= 0)
      if (site) { this.sim.order([e.id], { t: 'repair', id: site.id }); continue }
      const res = p.stored[1] / (p.cap[1] || 1) <= p.stored[0] / (p.cap[0] || 1) ? 1 : 0
      const g = nearestResource(this.sim, e, 30, res, true) ?? nearestResource(this.sim, e, 30, -1, true)
      if (g) this.sim.order([e.id], { t: 'harvest', id: g.id })
    }
  }

  /** Un ouvrier pris pour cible loin de la base se replie. */
  private shelter(mine: Ent[]) {
    const home = mine.find(e => e.type === 'vault')
    if (!home || !this.clever) return
    const hurt = mine.filter(e => e.def.worker && this.sim.tick - e.lastHit < 2 * HZ && Math.hypot(e.x - home.x, e.y - home.y) > 9)
    this.sim.order(hurt.map(e => e.id), { t: 'move', x: home.x, y: home.ty + home.def.size[1] + 1 })
  }

  private defend(mine: Ent[]) {
    const hit = mine.find(e => this.sim.tick - e.lastHit < 2 * HZ && !this.assault.has(e.id))
    if (!hit) return
    const idle = this.army(mine).filter(e => !e.orders.length && !e.auto && Math.hypot(e.x - hit.x, e.y - hit.y) > 5)
    this.sim.order(idle.map(e => e.id), { t: 'amove', x: hit.x, y: hit.y })
  }
}
