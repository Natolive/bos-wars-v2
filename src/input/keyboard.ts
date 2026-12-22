// Raccourcis clavier.
import { cancel } from '../game/orders.ts'
import { mine, recallGroup, selectNextIdle } from '../game/selection.ts'
import { camera, game, ME, selection } from '../game/state.ts'
import { shortcut } from '../ui/command-bar.ts'
import { showPause } from '../ui/dialogs.ts'
import { $ } from '../ui/dom.ts'
import { say } from '../ui/log.ts'
import { shiftSpeed } from '../ui/speed.ts'

/** Touches fléchées enfoncées. */
export const arrows = new Set<string>()

export function bindKeyboard() {
  addEventListener('keydown', press)
  addEventListener('keyup', e => arrows.delete(e.key.toLowerCase()))
  addEventListener('blur', () => arrows.clear())
}

function press(e: KeyboardEvent) {
  if (game.mode !== 'game' || $<HTMLDialogElement>('#dialog').open) return
  const key = e.key.toLowerCase(), modified = e.ctrlKey || e.metaKey || e.altKey
  if (key.startsWith('arrow')) { arrows.add(key); e.preventDefault(); return }
  if (e.repeat) return
  const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code)?.[2] // indépendant de la disposition AZERTY
  if (digit) { e.preventDefault(); group(+digit, modified); return }
  if (modified) return
  if (key === 'escape') {
    if (game.placing || game.attacking || game.building || selection.size) cancel()
    else showPause()
    return
  }
  if (key === ' ') { e.preventDefault(); goToAlert(); return }
  if (shortcut(key, e.shiftKey)) return // les commandes de la sélection passent avant les raccourcis généraux
  if (key === '+' || key === '=') shiftSpeed(1)
  else if (key === '-') shiftSpeed(-1)
  else if (key === 'p') showPause()
  else if (key === 'i') selectNextIdle()
}

function group(n: number, save: boolean) {
  if (!save) { recallGroup(n); return }
  game.groups[n] = mine().map(e => e.id)
  say(`Groupe ${n} enregistré`)
}

function goToAlert() {
  const at = game.alert ?? game.sim.owned(ME).find(e => e.type === 'vault')
  if (at) camera.moveTo(at)
}
