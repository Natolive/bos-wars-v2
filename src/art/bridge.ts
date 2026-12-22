// Tablier du pont, dessiné d'un seul tenant sur l'emprise des cases « r ».
import { canvas, lin, rr } from './canvas.ts'
import { hazard, lamp } from './shapes.ts'

/** Pixels par case. */
const R = 64
/** Débord sur les berges, en cases. */
const M = 1

export interface Bridge { tex: HTMLCanvasElement; x: number; y: number; w: number; h: number }

/** ponytail: un seul pont, horizontal, par carte. */
export function bridge(w: number, tiles: string): Bridge | null {
  const first = tiles.indexOf('r'), last = tiles.lastIndexOf('r')
  if (first < 0) return null
  const x = (first % w) - M, y = Math.floor(first / w) - M, bw = (last % w) - x + 1 + M, bh = Math.floor(last / w) - y + 1 + M
  const W = bw * R, H = bh * R, top = M * R, deck = H - 2 * top, [tex, c] = canvas(W, H)
  // Ombre sur l'eau, puis piles.
  c.filter = 'blur(10px)'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(R * 1.4, top + R * 0.3, W - R * 2.4, deck + R * 0.25); c.filter = 'none'
  for (let i = 1; i < 5; i++) for (const s of [0, 1]) {
    const px = (W * i) / 5 - R * 0.6, py = s ? H - top - R * 0.3 : top - R * 0.45
    c.fillStyle = lin(c, px, py, px + R * 1.2, py + R * 0.75, '#8b939a', '#3c4349'); rr(c, px, py, R * 1.2, R * 0.75, 10); c.fill()
  }
  // Chaussée en dalles usées.
  c.fillStyle = lin(c, 0, top, 0, H - top, '#777d82', '#62686d'); c.fillRect(0, top, W, deck)
  for (let i = 0; i < bw / 2; i++) for (let j = 0; j < 4; j++) {
    const px = i * 2 * R, py = top + (j * deck) / 4, k = (i * 7 + j * 13) % 5
    c.fillStyle = k < 2 ? `rgba(255,255,255,${0.03 + k * 0.02})` : `rgba(0,0,0,${k * 0.018})`; c.fillRect(px, py, 2 * R, deck / 4)
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(px, py, 2, deck / 4); c.fillRect(px, py, 2 * R, 2)
    c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(px + 2, py, 1.5, deck / 4); c.fillRect(px, py + 2, 2 * R, 1.5)
  }
  for (const k of [0.3, 0.42, 0.58, 0.7]) { c.fillStyle = 'rgba(20,18,16,.13)'; c.fillRect(0, top + deck * k - R * 0.16, W, R * 0.32) } // traces de chenilles
  c.fillStyle = 'rgba(235,205,120,.55)'
  for (let px = R * 1.6; px < W - R * 2; px += R * 1.5) c.fillRect(px, H / 2 - 4, R * 0.8, 8)
  // Joints de dilatation et bandes de danger aux deux entrées.
  for (const px of [R, W - R * 1.35]) hazard(c, px, top + R * 0.5, R * 0.35, deck - R)
  // Parapets d'acier et lampes.
  for (const py of [top, H - top - R * 0.42]) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, py + 7, W, R * 0.42)
    c.fillStyle = lin(c, 0, py, 0, py + R * 0.42, '#aeb7be', '#59626a'); c.fillRect(0, py, W, R * 0.42)
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, py, W, 2.5)
    for (let px = R * 0.5; px < W; px += R) { c.fillStyle = '#39424a'; c.fillRect(px - 4, py + 3, 8, R * 0.42 - 6) }
    for (let px = R * 2; px < W - R; px += R * 4) lamp(c, px - 9, py + R * 0.13, 18, 9, '#ffd98a')
  }
  return { tex, x, y, w: bw, h: bh }
}
