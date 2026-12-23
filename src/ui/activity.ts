// Panneau des travaux : chantiers et productions, puis bâtiments prévus, puis usines à l'arrêt.
import { icon } from '../art/icon.ts'
import { DEFS } from '../data/units.ts'
import { enqueue, issue } from '../game/orders.ts'
import { select } from '../game/selection.ts'
import { camera, game, ME } from '../game/state.ts'
import { type Plan, plannedBuilds } from '../sim/orders.ts'
import type { Ent } from '../sim/types.ts'
import { $, el } from './dom.ts'
import { ratio } from './info-panel.ts'

interface Row {
  /** change quand la ligne doit être reconstruite */
  key: string
  look: 'site' | 'making' | 'planned' | 'idle'
  type: string
  sub: string
  /** ce qui bloque ou freine, à la place du sous-titre */
  alert?: string
  /** avancement, de 0 à 1 */
  done?: number
  count?: number
  at: { x: number; y: number }
  select: number[]
  button?: { face: string; title: string; run: (shift: boolean) => void }
}

/** Part du débit demandé sous laquelle une production est signalée comme freinée. */
const SLOW = 0.5
/** Dernière unité produite par chaque bâtiment, pour la relancer. */
const lastMade = new WeakMap<Ent, string>()
let rows: Row[] = []

export function updateActivity() {
  const mine = game.sim.owned(ME), buildings = mine.filter(e => e.def.kind === 'building')
  const before = rows.map(r => r.key).join('|')
  rows = [
    ...buildings.filter(e => e.progress >= 0).map(e => site(e, mine)),
    ...buildings.filter(e => e.progress < 0 && e.queue.length).map(making),
    ...plannedBuilds(game.sim, ME).map(planned),
    // Le coffre-fort ne produit que rarement : à l'arrêt, il encombrerait la liste.
    ...buildings.filter(e => e.progress < 0 && e.type !== 'vault' && e.def.trains.length && !e.queue.length).map(idle),
  ]
  // Comme les autres panneaux : reconstruit seulement si la liste change, sinon les clics se perdent.
  if (rows.map(r => r.key).join('|') !== before) $('#activity').replaceChildren(...rows.map(build))
  rows.forEach((r, i) => {
    const n = $('#activity').children[i], sub = n.querySelector('.sub')!
    sub.textContent = r.alert ?? r.sub
    sub.classList.toggle('short', !!r.alert)
    if (r.done === undefined) return
    const k = Math.min(1, r.done)
    n.querySelector<HTMLElement>('.bar i')!.style.width = `${100 * k}%`
    n.querySelector('.pct')!.textContent = `${Math.floor(100 * k)} %`
  })
}

function site(e: Ent, mine: Ent[]): Row {
  const crew = mine.filter(u => u.orders.some(o => o.t === 'repair' ? o.id === e.id : o.t === 'build' && o.type === e.type && o.tx === e.tx && o.ty === e.ty))
  const working = crew.filter(u => u.work === e.id)
  return {
    key: `s${e.id}`, look: 'site', type: e.type, sub: crew.length && !working.length ? 'Ingénieur attendu' : 'Chantier',
    alert: crew.length ? slowed(working) : 'Sans ingénieur', done: ratio(e.progress, e.def.cost), at: e, select: [e.id],
  }
}

function making(e: Ent): Row {
  const type = e.queue[0]
  lastMade.set(e, type)
  return {
    key: `m${e.id},${type},${e.queue.length}`, look: 'making', type, sub: e.def.name, alert: slowed([e]),
    done: ratio(e.trained, DEFS[type].cost), count: e.queue.length, at: e, select: [e.id], button: adder(e, type, 'Ajouter'),
  }
}

function planned({ type, tx, ty, crew }: Plan): Row {
  const [w, h] = DEFS[type].size
  return {
    key: `p${type},${tx},${ty}`, look: 'planned', type, sub: 'Prévu', at: { x: tx + w / 2, y: ty + h / 2 }, select: crew,
    button: { face: '×', title: `Annuler : ${DEFS[type].name}`, run: () => issue({ t: 'cancelBuild', type, tx, ty }) },
  }
}

function idle(e: Ent): Row {
  const type = lastMade.get(e)
  return { key: `i${e.id},${type}`, look: 'idle', type: e.type, sub: 'À l’arrêt', at: e, select: [e.id], button: type ? adder(e, type, 'Relancer') : undefined }
}

const adder = (e: Ent, type: string, verb: string) =>
  ({ face: '+', title: `${verb} : ${DEFS[type].name} (Maj : 5)`, run: (shift: boolean) => enqueue([e], type, shift) })

/** Ressource qui freine nettement ces consommateurs, avec la part du débit qu'ils reçoivent. */
function slowed(users: Ent[]) {
  let want = 0, got = 0
  for (const { want: w, got: g } of users) if (w) { want += w[0] + w[1]; got += g[0] + g[1] }
  if (!want || got / want >= SLOW) return
  const p = game.sim.players[ME], needs = [0, 1].filter(r => users.some(u => u.want?.[r]))
  const supply = (r: number) => (p.prod[r] + Math.min(p.stored[r], 50)) / p.want[r] // comme updateEconomy
  const worst = needs.reduce((a, b) => (supply(b) < supply(a) ? b : a))
  return `${worst ? 'Magma' : 'Énergie'} à ${Math.floor((100 * got) / want)} %`
}

/** Les clics lisent la ligne du moment : l'équipe d'un bâtiment prévu peut changer sans reconstruction. */
function build({ look, type, count = 0, done, button }: Row, i: number) {
  const { name } = DEFS[type]
  const n = el(`<div class="${look}">
    <button class="go" title="Voir et sélectionner : ${name}"><img alt="" src="${icon(type)}"><span><b>${name}</b><small class="sub"></small></span><span class="num"><span class="pct"></span>${count > 1 ? `<small title="Unités dans la file">×${count}</small>` : ''}</span>${done === undefined ? '' : '<span class="bar"><i></i></span>'}</button>
    ${button ? `<button class="more" aria-label="${button.title}" title="${button.title}">${button.face}</button>` : ''}
  </div>`)
  const go = n.querySelector<HTMLElement>('.go')!, more = n.querySelector<HTMLElement>('.more')
  go.onclick = () => { select(rows[i].select); camera.moveTo(rows[i].at); go.blur() }
  if (more) more.onclick = ev => { rows[i].button!.run(ev.shiftKey); more.blur() }
  return n
}
