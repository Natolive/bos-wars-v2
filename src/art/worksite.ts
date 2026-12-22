// Matériel de chantier et d'atelier : dalle, charpente, grue, bras robotisé.
import { canvas, lin, memo, PX, rr } from './canvas.ts'
import { bolts, grime, hazard, unit } from './shapes.ts'
import { DEFS } from '../data/units.ts'

const STEEL = '#d08a35'

/** Dalle coffrée, aux dimensions du dessin final (une case de marge autour). */
export const foundationArt: (type: string) => HTMLCanvasElement = memo((type: string) => {
  const [w, h] = DEFS[type].size, W = w * PX, H = h * PX, [cv, c] = canvas(W + 2 * PX, H + 2 * PX); c.translate(PX, PX)
  rr(c, 0, 0, W, H, 14); c.fillStyle = '#5a4a36'; c.fill()
  rr(c, 10, 10, W - 20, H - 20, 10); c.fillStyle = lin(c, 0, 0, W, H, '#7d7f80', '#5b5e61'); c.fill()
  c.strokeStyle = 'rgba(70,40,22,.6)'; c.lineWidth = 2; c.beginPath() // fers à béton
  for (let x = 24; x < W - 16; x += 24) { c.moveTo(x, 16); c.lineTo(x, H - 16) }
  for (let y = 24; y < H - 16; y += 24) { c.moveTo(16, y); c.lineTo(W - 16, y) }
  c.stroke()
  hazard(c, 10, 2, W - 20, 7); hazard(c, 10, H - 9, W - 20, 7)
  grime(cv)
  return cv
})

/** Charpente métallique, à la hauteur du bâtiment. */
export const frameArt: (type: string, height: number) => HTMLCanvasElement = memo((type: string, height: number) => {
  const [w, h] = DEFS[type].size, W = w * PX, H = h * PX, [cv, c] = canvas(W + 2 * PX, H + 2 * PX); c.translate(PX, PX)
  const m = w > 1 ? 26 : 12, nx = Math.max(1, Math.round(w / 1.4)), ny = Math.max(1, Math.round(h / 1.4))
  const X = (i: number) => m + ((W - 2 * m) * i) / nx, Y = (j: number) => m + 12 + ((H - 2 * m - 12) * j) / ny
  const beam = (x0: number, y0: number, x1: number, y1: number, k: number) => {
    c.lineCap = 'round'
    for (const [off, width, col] of [[4, k + 2, 'rgba(0,0,0,.35)'], [0, k + 2, '#5c3711'], [0, k, STEEL], [-k * 0.22, k * 0.25, '#ffd08a']] as const) { c.strokeStyle = col; c.lineWidth = width; c.beginPath(); c.moveTo(x0 + off, y0 + off); c.lineTo(x1 + off, y1 + off); c.stroke() }
  }
  const k = w > 1 ? 7 : 4
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) beam(X(i), Y(j), X(i), Y(j) - height, k)
  for (let i = 0; i < nx; i++) { beam(X(i), Y(ny), X(i + 1), Y(ny) - height, k * 0.5); beam(X(i + 1), Y(ny), X(i), Y(ny) - height, k * 0.5) }
  for (let j = 0; j <= ny; j++) beam(X(0), Y(j) - height, X(nx), Y(j) - height, k)
  for (let i = 0; i <= nx; i++) { beam(X(i), Y(0) - height, X(i), Y(ny) - height, k); for (let j = 0; j <= ny; j++) bolts(c, X(i), Y(j) - height, 0, 1) }
  return cv
})

/** Longueur de la flèche, en pixels de texture. */
export const CRANE_REACH = 250

/** Flèche de grue, pivot au centre de la toile. */
export const craneArt: () => HTMLCanvasElement = memo(() => unit(560, c => {
  const L = CRANE_REACH
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-60, 14, L + 60, 12)
  c.lineWidth = 3.5; c.strokeStyle = '#b8791f'; c.beginPath()
  for (let x = 0; x < L; x += 20) { c.moveTo(x, -9); c.lineTo(x + 10, 9); c.lineTo(x + 20, -9) }
  c.stroke()
  c.lineWidth = 5; c.strokeStyle = '#f2b53c'; c.beginPath(); c.moveTo(-60, -9); c.lineTo(L, -9); c.moveTo(-60, 9); c.lineTo(L, 9); c.stroke()
  rr(c, -74, -17, 34, 34, 4); c.fillStyle = '#5b636b'; c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.stroke() // contrepoids
  rr(c, -18, -18, 36, 36, 6); c.fillStyle = lin(c, -18, -18, 18, 18, '#ffd46f', '#c07f1d'); c.fill()
  rr(c, 2, -11, 12, 22, 3); c.fillStyle = '#9fe6ff'; c.fill()
}))

/** Charge suspendue : une poutrelle. */
export const loadArt: () => HTMLCanvasElement = memo(() => unit(90, c => {
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(-22, 14, 60, 12)
  rr(c, -32, -6, 64, 12, 2); c.fillStyle = lin(c, 0, -6, 0, 6, '#ffd08a', STEEL, '#7a4a17'); c.fill()
  c.strokeStyle = '#20252b'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, -6); c.lineTo(0, -20); c.lineTo(20, -6); c.stroke()
}))

/** Bras de montage : pivot au centre, outil vers la droite. */
export const armArt: (length: number) => HTMLCanvasElement = memo((length: number) => unit(length * 2 + 30, c => {
  c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 9, length, 9)
  rr(c, 0, -7, length * 0.62, 14, 6); c.fillStyle = lin(c, 0, -7, 0, 7, '#ffd46f', '#e09a2a', '#8a5714'); c.fill()
  rr(c, length * 0.52, -5, length * 0.42, 10, 4); c.fillStyle = lin(c, 0, -5, 0, 5, '#d5dde4', '#69747f'); c.fill()
  c.beginPath(); c.arc(length * 0.57, 0, 9, 0, 7); c.fillStyle = '#39424b'; c.fill()
  c.beginPath(); c.moveTo(length * 0.92, -5); c.lineTo(length, 0); c.lineTo(length * 0.92, 5); c.fillStyle = '#20252b'; c.fill()
  c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fillStyle = lin(c, -14, -14, 14, 14, '#6d7883', '#2b323a'); c.fill(); bolts(c, 0, 0, 9, 6)
}))
