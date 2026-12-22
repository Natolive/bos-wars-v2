// Souris sur le champ de bataille : sélection, ordres, caméra.
import { attackAt, cancel, commandAt, placeBuilding, recycle, updateGhost } from '../game/orders.ts'
import { pick, selectAt, selectBox, selectSameType } from '../game/selection.ts'
import { camera, game, ME, overlay } from '../game/state.ts'
import { $ } from '../ui/dom.ts'

/** En dessous de cette distance, un glisser compte comme un clic. */
const DRAG_THRESHOLD = 6

export const mouse = { x: innerWidth / 2, y: innerHeight / 2, inside: false }
let drag: { x: number; y: number; add: boolean } | null = null
let pan: { x: number; y: number } | null = null
export const isDragging = () => !!(drag || pan)

export function bindPointer() {
  const stage = $('#stage')
  stage.addEventListener('contextmenu', e => e.preventDefault())
  stage.addEventListener('pointerdown', press)
  stage.addEventListener('dblclick', e => { if (game.mode === 'game') selectSameType(e.clientX, e.clientY) })
  stage.addEventListener('wheel', e => {
    e.preventDefault()
    if (game.mode === 'game') camera.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0014))
  }, { passive: false })
  addEventListener('pointermove', move)
  addEventListener('pointerup', release)
  addEventListener('blur', () => { mouse.inside = false; drag = pan = overlay.box = null })
  document.documentElement.addEventListener('pointerleave', () => { mouse.inside = false })
}

function press(e: PointerEvent) {
  if (game.mode !== 'game' || game.paused) return
  const { clientX: sx, clientY: sy, shiftKey: shift } = e
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  Object.assign(mouse, { x: sx, y: sy, inside: true })
  if (e.button === 1) { pan = { x: sx, y: sy }; e.preventDefault(); return }

  const at = camera.toWorld(sx, sy), target = pick(sx, sy)
  if (e.button === 2) {
    if (e.altKey && target?.owner === ME && target.def.kind === 'building') recycle(target, shift)
    else if (game.placing || game.attacking) cancel()
    else commandAt(at.x, at.y, target, shift)
  } else if (game.placing) { updateGhost(sx, sy); placeBuilding(shift) }
  else if (game.attacking) attackAt(at.x, at.y, target, shift)
  else drag = { x: sx, y: sy, add: shift }
}

function move(e: PointerEvent) {
  const { clientX: x, clientY: y } = e
  Object.assign(mouse, { x, y, inside: true })
  if (pan) { camera.pan(pan.x - x, pan.y - y); pan = { x, y } }
  if (drag) overlay.box = Math.hypot(x - drag.x, y - drag.y) > DRAG_THRESHOLD ? [drag.x, drag.y, x, y] : null
}

function release(e: PointerEvent) {
  if (pan) { pan = null; return }
  if (!drag) return
  const { x, y, add } = drag
  if (overlay.box) selectBox([x, y, e.clientX, e.clientY], add)
  else selectAt(e.clientX, e.clientY, add)
  drag = overlay.box = null
}
