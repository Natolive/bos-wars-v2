// Recherche de chemin A* sur la grille, avec lissage du trajet.
import type { World } from './world.ts'
import { hypot } from '../util/math.ts'

/** Détour accepté, en cases, pour éviter une case occupée par une unité à l'arrêt. */
const CROWD_COST = 3

export class Pathfinder {
  private world: World
  // Tampons réutilisés d'une recherche à l'autre ; `run` évite de devoir les vider.
  private g: Float32Array
  private from: Int32Array
  private mark: Int32Array
  private shut: Int32Array
  private run = 0

  constructor(world: World) {
    const n = world.w * world.h
    this.world = world
    this.g = new Float32Array(n)
    this.from = new Int32Array(n)
    this.mark = new Int32Array(n)
    this.shut = new Int32Array(n)
  }

  /** A* sur 8 directions ; renvoie le chemin vers la case atteignable la plus proche. */
  find(e: { x: number; y: number }, x: number, y: number, range: number, w: number, h: number): number[] {
    const W = this.world.w, run = ++this.run
    let sx = Math.min(W - 1, Math.max(0, e.x | 0)), sy = Math.min(this.world.h - 1, Math.max(0, e.y | 0))
    if (this.world.blocked(sx, sy)) { const f = this.world.freeNear(sx, sy); if (!f) return []; [sx, sy] = f }
    const dist = (i: number, j: number) => hypot(Math.max(x - i - 0.5, 0, i + 0.5 - x - w), Math.max(y - j - 0.5, 0, j + 0.5 - y - h))
    let goal = Math.max(range, w ? 0.75 : 0.71)
    // But coupé de nous : on vise tout de suite la case la plus proche, au lieu de fouiller toute la zone pour rien.
    const { world } = this, zone = world.region(sx, sy)
    if (w ? !world.touches(x, y, [w, h], zone) : world.region(x | 0, y | 0) !== zone) goal = Math.max(goal, this.nearest(zone, dist))
    const heapF: number[] = [], heapN: number[] = []
    const push = (n: number, f: number) => {
      let i = heapF.length; heapF.push(f); heapN.push(n)
      while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapF[i] = heapF[p]; heapN[i] = heapN[p]; i = p }
      heapF[i] = f; heapN[i] = n
    }
    const pop = () => {
      const top = heapN[0], f = heapF.pop()!, n = heapN.pop()!, len = heapF.length
      if (len) {
        let i = 0
        for (;;) {
          let c = 2 * i + 1; if (c >= len) break
          if (c + 1 < len && heapF[c + 1] < heapF[c]) c++
          if (heapF[c] >= f) break
          heapF[i] = heapF[c]; heapN[i] = heapN[c]; i = c
        }
        heapF[i] = f; heapN[i] = n
      }
      return top
    }
    const start = sy * W + sx
    this.g[start] = 0; this.from[start] = -1; this.mark[start] = run
    push(start, dist(sx, sy))
    let best = start, bd = dist(sx, sy)
    while (heapF.length) {
      const n = pop()
      if (this.shut[n] === run) continue
      this.shut[n] = run
      const nx = n % W, ny = (n / W) | 0, d = dist(nx, ny)
      if (d < bd) { bd = d; best = n }
      if (d <= goal) break
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const mx = nx + dx, my = ny + dy
        if (this.world.blocked(mx, my) || (dx && dy && (this.world.blocked(mx, ny) || this.world.blocked(nx, my)))) continue
        const m = my * W + mx
        if (this.shut[m] === run) continue
        // Contourner une unité à l'arrêt vaut un détour de quelques cases, pas plus.
        const g = this.g[n] + (dx && dy ? 1.4142 : 1) + (this.world.crowded(mx, my) ? CROWD_COST : 0)
        if (this.mark[m] === run && this.g[m] <= g) continue
        this.mark[m] = run; this.g[m] = g; this.from[m] = n
        push(m, g + dist(mx, my))
      }
    }
    const cells: number[] = []
    for (let n = best; n >= 0; n = this.from[n]) cells.push(n)
    cells.reverse()
    // Lissage : on saute les étapes visibles en ligne droite.
    const out: number[] = []
    let cx = e.x, cy = e.y, i = 0
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 14)
      while (j > i + 1 && !this.clear(cx, cy, (cells[j] % W) + 0.5, ((cells[j] / W) | 0) + 0.5)) j--
      cx = (cells[j] % W) + 0.5; cy = ((cells[j] / W) | 0) + 0.5; out.push(cx, cy); i = j
    }
    // Déjà dans la bonne case, mais pas encore à portée : on rejoint son centre au lieu de rester figé.
    if (!out.length && range >= 0.5) out.push((cells[0] % W) + 0.5, ((cells[0] / W) | 0) + 0.5)
    // Dernier pas : le point exact plutôt que le centre de la case.
    if (!w && range < 0.5 && !this.world.blocked(x | 0, y | 0) && (cells.at(-1)! === (y | 0) * W + (x | 0) || this.clear(cx, cy, x, y))) {
      if (bd < 1.5) out.push(x, y)
    }
    return out
  }

  /** Distance au but depuis la case de cette zone qui en est la plus proche. */
  private nearest(zone: number, dist: (x: number, y: number) => number) {
    let min = Infinity
    for (let y = 0; y < this.world.h; y++) for (let x = 0; x < this.world.w; x++) if (this.world.region(x, y) === zone) min = Math.min(min, dist(x, y))
    return min
  }

  /** Vrai si rien ne gêne une unité allant en ligne droite d'un point à l'autre. */
  private clear(x0: number, y0: number, x1: number, y1: number) {
    const d = hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 4), nx = (-(y1 - y0) / (d || 1)) * 0.3, ny = ((x1 - x0) / (d || 1)) * 0.3
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n
      if (this.world.blocked((x + nx) | 0, (y + ny) | 0) || this.world.blocked((x - nx) | 0, (y - ny) | 0)) return false
      if (i < n && hypot(x - x0, y - y0) > 1 && this.world.crowded(x | 0, y | 0)) return false
    }
    return true
  }
}
