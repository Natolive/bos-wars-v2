// Tableau de bord : ressources, horloge, ingénieurs inactifs, et rafraîchissement des panneaux.
import { isMuted, setMuted } from '../audio/sound.ts'
import { idleWorkers, selectNextIdle } from '../game/selection.ts'
import { game, ME, selection } from '../game/state.ts'
import { HZ } from '../sim/types.ts'
import { updateActivity } from './activity.ts'
import { refreshCommands } from './command-bar.ts'
import { showPause } from './dialogs.ts'
import { $, duration, fmt } from './dom.ts'
import { refreshInfo, updateCard } from './info-panel.ts'
import { cycleSpeed } from './speed.ts'

const RESOURCES = ['énergie', 'magma']
let shown = ''

export function bindHud() {
  $('#idle').onclick = selectNextIdle
  $('#pause').onclick = showPause
  $('#speed').onclick = cycleSpeed
  $('#sound').onclick = () => { setMuted(!isMuted()); showSound() }
  showSound()
}

function showSound() {
  $('#sound').textContent = isMuted() ? 'Son coupé' : 'Son'
  $('#sound').title = isMuted() ? 'Remettre le son' : 'Couper le son'
}

export function updateHud() {
  RESOURCES.forEach((name, r) => { $(`#res${r}`).innerHTML = resource(name, r) })
  $('#clock').textContent = duration(game.played)
  $('#pause').textContent = game.net ? 'Menu' : 'Pause'
  const idle = idleWorkers().length
  $('#idle').hidden = !idle
  $('#idle').textContent = `${idle} inactif${idle > 1 ? 's' : ''}`
  updateActivity()
  updatePanels()
}

function resource(name: string, r: number) {
  const p = game.sim.players[ME], have = p.stored[r] / HZ, cap = p.cap[r] / HZ, short = p.want[r] > p.used[r] + 0.5
  return `<b class="num">${fmt(have)} <small>${name} / ${fmt(cap)}</small></b>
    <div class="flow num"><span class="plus">+${fmt(p.prod[r])}</span><br><span class="${short ? 'short' : ''}" title="Consommé / demandé par seconde">−${fmt(p.used[r])}${short ? ` / ${fmt(p.want[r])}` : ''}</span></div>
    <div class="bar"><i style="width:${Math.min(100, (100 * have) / (cap || 1))}%"></i></div>`
}

/** Ne reconstruit les panneaux que si leur contenu change, sinon les clics se perdent. */
function updatePanels() {
  for (const id of selection) if (!game.sim.get(id)) selection.delete(id)
  const entities = [...selection].map(id => game.sim.get(id)!), one = entities.length === 1 ? entities[0] : null
  const key = [...selection, '|', game.building, game.placing, game.attacking, one?.queue, one && one.progress >= 0].join()
  if (game.panelsDirty || key !== shown) {
    game.panelsDirty = false
    shown = key
    refreshCommands()
    refreshInfo(entities)
  }
  if (one) updateCard(one)
}
