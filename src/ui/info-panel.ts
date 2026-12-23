// Panneau de la sélection : fiche d'une entité, ou résumé d'un groupe.
import { icon } from '../art/icon.ts'
import { DEFS } from '../data/units.ts'
import { issue } from '../game/orders.ts'
import { select } from '../game/selection.ts'
import { game, isFoe, ME, team } from '../game/state.ts'
import { HZ, isHotspot, type Ent, type Order } from '../sim/types.ts'
import { $, el, fmt } from './dom.ts'

const ACTIVITY: Record<Order['t'], string> = {
  move: 'en déplacement', amove: 'en attaque', attack: 'en attaque', build: 'va construire', repair: 'au travail', harvest: 'en récolte',
}
/** Avancement d'un chantier ou d'une production, de 0 à 1. */
export const ratio = (done: number, [energy, magma]: readonly number[]) => done / ((energy || magma) * HZ)

export function refreshInfo(entities: Ent[]) {
  $('#info').replaceChildren(...(entities.length > 1 ? [group(entities)] : entities.flatMap(card)))
}

function card(e: Ent) {
  const nodes = [el(`<div class="one"><img alt="" src="${icon(e.type, team(e.owner))}"><div><h2>${e.def.name}</h2>${e.owner >= 0 ? '<div class="hp"><i></i></div>' : ''}<p class="state num"></p><p>${stats(e)}</p></div></div>`)]
  if (e.owner === ME && e.queue.length) nodes.push(queue(e))
  return nodes
}

function stats({ def: d, efficiency }: Ent) {
  if (d.range) return `Dégâts ${d.dmg}${d.pierce ? ` + ${d.pierce} perforants` : ''}, portée ${d.range}, blindage ${d.armor}`
  if (d.kind === 'neutral') return d.hint
  if (d.produces[0]) return `Produit ${d.produces[0]} énergie/s`
  if (d.produces[1]) return `Produit ${d.produces[1] * efficiency} magma/s`
  return `Blindage ${d.armor}`
}

function queue(e: Ent) {
  const box = el('<div class="queue"></div>')
  e.queue.forEach((type, i) => {
    const { name } = DEFS[type], b = el(`<button title="Annuler : ${name}"><img alt="${name}" src="${icon(type)}">${i ? '' : '<i></i>'}</button>`)
    b.onclick = () => { issue({ t: 'cancelTrain', id: e.id, index: i, type }); game.panelsDirty = true }
    box.append(b)
  })
  return box
}

function group(entities: Ent[]) {
  const box = el('<div class="group"></div>')
  for (const [type, list] of Map.groupBy(entities, e => e.type)) {
    const { name } = DEFS[type], b = el(`<button title="Garder seulement : ${name}"><img alt="${name}" src="${icon(type)}"><span class="count num">${list.length}</span></button>`)
    b.onclick = () => select(list.map(e => e.id))
    box.append(b)
  }
  return box
}

/** Met à jour les valeurs changeantes de la fiche sans la reconstruire. */
export function updateCard(e: Ent) {
  const hp = $('#info .hp i'), state = $('#info .state'), training = $('#info .queue i')
  if (hp) {
    const site = e.progress >= 0, k = site ? ratio(e.progress, e.def.cost) : e.hp / e.def.hp
    hp.style.width = `${100 * k}%`
    hp.style.background = site ? 'var(--energy)' : k > 0.6 ? 'var(--good)' : k > 0.3 ? '#ffc24a' : 'var(--bad)'
  }
  if (state) state.textContent = status(e)
  if (training && e.queue[0]) training.style.width = `${100 * ratio(e.trained, DEFS[e.queue[0]].cost)}%`
}

function status(e: Ent) {
  if (isHotspot(e.type)) return ''
  if (e.owner < 0) return `${fmt((e.held[0] || e.held[1]) / HZ)} ${e.held[0] ? 'énergie' : 'magma'} restant`
  if (e.progress >= 0) return `En construction, ${Math.floor(100 * ratio(e.progress, e.def.cost))} %`
  const hp = `${Math.ceil(e.hp)} / ${e.def.hp} PV`
  if (e.owner !== ME) return `${isFoe(e.owner) ? 'Ennemi' : 'Allié'}, ${hp}`
  const activity = e.orders[0] ? ACTIVITY[e.orders[0].t] : e.queue.length ? 'en production' : ''
  return activity ? `${hp}, ${activity}` : hp
}
