// Boutons de commande de la sélection, et leurs raccourcis.
import { icon } from '../art/icon.ts'
import { blip } from '../audio/sound.ts'
import { BUILDABLE, DEFS } from '../data/units.ts'
import { cancel, issue } from '../game/orders.ts'
import { mine } from '../game/selection.ts'
import { game, selection } from '../game/state.ts'
import { MAX_QUEUE } from '../sim/orders.ts'
import { HZ, type Ent } from '../sim/types.ts'
import { $, el, fmt } from './dom.ts'
import { say } from './log.ts'

interface Command {
  key: string
  title: string
  hint: string
  img?: string
  svg?: string
  cost?: [number, number]
  secs?: number
  on?: boolean
  run: (shift: boolean) => void
}

const SVG = {
  attack: '<path d="M5 27 21 11M17 7l8 8M21 11l6-6M8 20l4 4"/>', stop: '<path d="M11 4h10l7 7v10l-7 7H11l-7-7V11z"/><path d="M11 16h10"/>',
  build: '<path d="M4 28V14l12-9 12 9v14z"/><path d="M16 13v10M11 18h10"/>', back: '<path d="M13 7 5 15l8 8M5 15h15a7 7 0 0 1 0 14"/>', trash: '<path d="M6 9h20M12 9V5h8v4M9 9l1 18h12l1-18"/>',
}
const KEY_LABEL: Record<string, string> = { escape: 'Échap', delete: 'Suppr' }
const DEMOLISH_DELAY = 3 * HZ

let commands: Command[] = []

/** Exécute la commande liée à une touche ; faux si aucune n'y répond. */
export function shortcut(key: string, shift: boolean) {
  const c = commands.find(c => c.key === key)
  c?.run(shift)
  return !!c
}

export function refreshCommands() {
  commands = available()
  $('#tip').hidden = true
  $('#cmd').replaceChildren(...commands.map(button))
}

function available(): Command[] {
  const all = mine(), units = all.filter(e => e.def.kind !== 'building')
  if (game.building && all.some(e => e.type === 'engineer')) return buildList()
  if (units.length) return unitCommands(units)
  if (!all.length || all.some(e => e.type !== all[0].type)) return []
  return [...(all[0].progress >= 0 ? [] : all[0].def.trains.map(t => train(t, all[0].def.rate))), DEMOLISH]
}

/** Aspect commun à tout ce qui se produit ; la durée est celle au débit maximal. */
function product(type: string, rate: readonly number[]) {
  const { key, name: title, hint, cost } = DEFS[type]
  return { key, title, hint, cost, img: icon(type), secs: Math.max(cost[0] / rate[0], cost[1] / rate[1]) / game.speed }
}

function buildList(): Command[] {
  return [
    ...BUILDABLE.map(type => ({
      ...product(type, DEFS.engineer.rate),
      on: game.placing === type,
      run: () => { game.placing = type; game.attacking = false; game.panelsDirty = true },
    })),
    { key: 'escape', svg: SVG.back, title: 'Retour', hint: 'Échap', run: cancel },
  ]
}

function unitCommands(units: Ent[]): Command[] {
  const list: Command[] = []
  if (units.some(e => e.type === 'engineer')) list.push({
    key: 'b', svg: SVG.build, title: 'Construire', hint: 'Ouvre la liste des bâtiments.',
    run: () => { game.building = true; game.panelsDirty = true },
  })
  if (units.some(e => e.def.range || e.def.heals)) list.push({
    key: 'a', svg: SVG.attack, title: 'Attaquer en avançant', hint: 'Puis cliquez une destination ou une cible.', on: game.attacking,
    run: () => { game.attacking = true; game.placing = null; game.panelsDirty = true },
  })
  list.push({ key: 's', svg: SVG.stop, title: 'Stop', hint: 'Annule les ordres en cours.', run: () => issue({ t: 'stop', ids: [...selection] }) })
  return list
}

function train(type: string, rate: readonly number[]): Command {
  return {
    ...product(type, rate),
    run: shift => {
      const makers = mine()
      if (makers.every(b => b.queue.length >= MAX_QUEUE)) { say('File d’attente pleine.', true); return }
      issue({ t: 'train', ids: makers.map(b => b.id), type, count: shift ? 5 : 1 })
      blip(480)
    },
  }
}

const DEMOLISH: Command = {
  key: 'delete', svg: SVG.trash, title: 'Démolir',
  hint: 'Détruit sans rien récupérer. Pour récupérer 50 % du magma, sélectionnez un ingénieur puis maintenez Alt et faites un clic droit.',
  run: () => {
    if (game.sim.tick > game.demolishUntil) {
      game.demolishUntil = game.sim.tick + DEMOLISH_DELAY
      say('Appuyez une seconde fois pour démolir.', true)
      return
    }
    game.demolishUntil = 0
    issue({ t: 'destroy', ids: mine().map(e => e.id) })
    selection.clear()
  },
}

function button(c: Command) {
  const face = c.img ? `<img alt="" src="${c.img}">` : `<svg viewBox="0 0 32 32">${c.svg}</svg>`
  const n = el(`<button aria-label="${c.title}" class="${c.on ? 'on' : ''}">${face}<kbd>${KEY_LABEL[c.key] ?? c.key.toUpperCase()}</kbd></button>`)
  n.onclick = e => { c.run(e.shiftKey); n.blur() }
  n.onpointerenter = n.onfocus = () => showTip(c)
  n.onpointerleave = n.onblur = () => { $('#tip').hidden = true }
  return n
}

function showTip(c: Command) {
  const tip = $('#tip')
  const cost = c.cost ? `<div class="cost num"><span>${fmt(c.cost[0])} énergie</span><span>${fmt(c.cost[1])} magma</span><span>${Math.round(c.secs!)} s</span></div>` : ''
  tip.innerHTML = `<h3>${c.title}</h3>${cost}<p>${c.hint}</p>`
  tip.hidden = false
  tip.style.bottom = `${innerHeight - $('#cmd').getBoundingClientRect().top + 8}px`
}
