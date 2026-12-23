// Tout ce qu'un joueur peut faire, sous forme de données : appliqué sur-le-champ en solo, transmis en ligne.
// Une commande peut venir d'un autre navigateur : rien n'est cru sur parole, et ce qui est invalide est ignoré.
import { BUILDABLE } from '../data/units.ts'
import { cancelPlan } from './orders.ts'
import type { Sim } from './sim.ts'
import type { Ent, Order } from './types.ts'

export type Command =
  | { t: 'order'; ids: number[]; order: Order; queued: boolean }
  | { t: 'stop' | 'destroy'; ids: number[] }
  | { t: 'train'; ids: number[]; type: string; count: number }
  | { t: 'cancelTrain'; id: number; index: number; type: string }
  | { t: 'cancelBuild'; type: string; tx: number; ty: number }
  | { t: 'rally'; ids: number[]; x: number; y: number }

const MAX_TRAIN = 5

export function applyCommand(sim: Sim, player: number, command: unknown) {
  const c = (command ?? {}) as Command
  const mine = (ids: unknown) => Array.isArray(ids)
    ? [...new Set(ids)].map(id => sim.get(id)).filter((e): e is Ent => e?.owner === player) : []
  switch (c.t) {
    case 'order': {
      const order = checkOrder(sim, player, c.order)
      if (order) sim.order(mine(c.ids).map(e => e.id), order, c.queued === true)
      return
    }
    case 'stop': sim.stop(mine(c.ids).map(e => e.id)); return
    case 'destroy': for (const e of mine(c.ids)) sim.destroy(e.id); return
    case 'train': {
      const makers = mine(c.ids)
      for (let i = 0; i < Math.min(MAX_TRAIN, Number(c.count)) && makers.length; i++) { // réparti sur le moins chargé
        const b = makers.reduce((a, b) => (b.queue.length < a.queue.length ? b : a))
        if (!sim.train(b.id, c.type)) return
      }
      return
    }
    // Le type évite d'annuler la suivante si celle-ci vient de sortir.
    case 'cancelTrain': if (mine([c.id])[0]?.queue[c.index] === c.type) sim.cancelTrain(c.id, c.index); return
    case 'cancelBuild': cancelPlan(sim, player, c.type, c.tx, c.ty); return
    case 'rally': {
      const at = point(sim, c)
      if (at) for (const b of mine(c.ids)) if (b.def.trains.length) b.rally = { ...at }
    }
  }
}

function point(sim: Sim, { x, y }: { x: number; y: number }) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  return { x: Math.min(sim.w - 0.01, Math.max(0, x)), y: Math.min(sim.h - 0.01, Math.max(0, y)) }
}

/** Copie de l'ordre réduite aux champs attendus, ou rien s'il est invalide. */
function checkOrder(sim: Sim, player: number, o: Order | undefined): Order | undefined {
  switch (o?.t) {
    case 'move': case 'amove': { const at = point(sim, o); return at && { t: o.t, ...at } }
    case 'build': {
      const { type, tx, ty } = o
      const inside = Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && ty >= 0 && tx < sim.w && ty < sim.h
      return inside && BUILDABLE.includes(type) ? { t: 'build', type, tx, ty } : undefined
    }
    case 'attack': case 'repair': case 'harvest': {
      const owner = sim.get(o.id)?.owner
      if (owner === undefined) return
      const allowed = o.t === 'attack' ? owner >= 0 && !sim.allied(owner, player) : owner === player || (o.t === 'harvest' && owner < 0)
      return allowed ? { t: o.t, id: o.id } : undefined
    }
  }
}

/** Empreinte de l'état : deux simulations restées identiques donnent le même nombre. */
export function fingerprint(sim: Sim) {
  const values = [sim.tick, sim.shots.length, ...sim.players.flatMap(p => p.stored)]
  for (const e of sim.ents.values()) values.push(e.id, e.owner, e.x, e.y, e.hp, e.aim, e.progress, e.trained, e.orders.length, e.held[0], e.held[1])
  let h = 0x811c9dc5
  for (const word of new Uint32Array(new Float64Array(values).buffer)) h = Math.imul(h ^ word, 0x01000193)
  return h >>> 0
}
