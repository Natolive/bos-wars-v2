// Cartes originales, symétriques par rotation de 180° pour un départ équitable.
import { noise, rng, smooth } from '../util/noise.ts'
import type { MapData } from '../sim/types.ts'
import { cos, hypot, sin } from '../util/math.ts'

type P = [x: number, y: number]
interface Plan {
  title: string; size: number; seed: number
  /** centre de la base du joueur 0 (l'autre est symétrique) */
  base: P
  /** g, x, w, ou r (pont : praticable mais non constructible) pour une case, avant ouverture des routes */
  paint: (x: number, y: number, n: number) => 'g' | 'x' | 'w' | 'r'
  /** routes toujours praticables : [demi-largeur, points...] */
  roads: [number, ...P[]][]
  spots: P[]; weak: P[]; rocks: P[]
  /** densité des forêts, 0 à 1 */
  forest: number
}

function segment(x: number, y: number, [ax, ay]: P, [bx, by]: P) {
  const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return hypot(x - ax - dx * t, y - ay - dy * t)
}

export function buildMap(p: Plan): MapData {
  const S = p.size, r = rng(p.seed), tiles: string[] = Array(S * S), road = new Uint8Array(S * S)
  const mirror = ([x, y]: P): P => [S - 1 - x, S - 1 - y]
  const open = [...p.spots, ...p.weak]
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, j = S * S - 1 - i
    if (j < i) break
    let t: string = p.paint(x, y, noise(x * 0.16 + p.seed, y * 0.16) * 0.65 + noise(x * 0.4, y * 0.4 + p.seed) * 0.35)
    const clear = (q: P, d: number) => hypot(x - q[0], y - q[1]) < d || hypot(S - 1 - x - q[0], S - 1 - y - q[1]) < d
    let onRoad = false
    for (const [w, ...pts] of p.roads) for (let k = 1; k < pts.length; k++)
      if (Math.min(segment(x, y, pts[k - 1], pts[k]), segment(S - 1 - x, S - 1 - y, pts[k - 1], pts[k])) < w) onRoad = true
    if (onRoad || clear(p.base, 14) || open.some(s => clear(s, 3.6))) t = 'g'
    if (onRoad || clear(p.base, 14)) road[i] = road[j] = 1
    tiles[i] = tiles[j] = t
  }
  const units: MapData['units'] = [], used = new Uint8Array(S * S)
  const both = (type: string, x: number, y: number, size: number) => {
    const mx = S - x - size, my = S - y - size
    for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) for (const q of [(y + b) * S + x + a, (my + b) * S + mx + a]) if (used[q] || tiles[q] !== 'g') return
    if (Math.abs(mx - x) < size && Math.abs(my - y) < size) return
    for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) { used[(y + b) * S + x + a] = 1; used[(my + b) * S + mx + a] = 1 }
    units.push([type, -1, x, y], [type, -1, mx, my])
  }
  for (const [pl, [bx, by]] of [p.base, mirror(p.base)].entries()) {
    const vx = Math.round(bx) - 3, vy = Math.round(by) - 3
    units.push(['vault', pl, vx, vy])
    for (let b = -1; b < 9; b++) for (let a = -1; a < 9; a++) used[(vy + b) * S + vx + a] = 1
    for (let k = 0; k < 4; k++) units.push(['engineer', pl, vx + 1 + k, pl ? vy - 2 : vy + 7])
  }
  for (const [x, y] of p.spots) both('hotspot', x, y, 2)
  for (const [x, y] of p.weak) both('weakhotspot', x, y, 2)
  for (const [x, y] of p.rocks) for (let k = 0; k < 5; k++) both(`rock-${1 + Math.floor(r() * 5)}`, Math.round(x + (r() - 0.5) * 5), Math.round(y + (r() - 0.5) * 5), 1)
  for (let y = 1; y < S / 2; y++) for (let x = 1; x < S - 1; x++) {
    const near = open.some(s => hypot(x - s[0] - 0.5, y - s[1] - 0.5) < 3.5 || hypot(S - 1 - x - s[0] - 0.5, S - 1 - y - s[1] - 0.5) < 3.5)
    if (!road[y * S + x] && !near && noise(x * 0.19 + 40, y * 0.19 + p.seed) > 1 - p.forest && r() < 0.5) both('tree', x, y, 1)
  }
  // Quelques arbres en lisière de base : première source d'énergie.
  for (let k = 0; k < 9; k++) { const a = Math.PI * (0.75 + k * 0.085); both('tree', Math.round(p.base[0] + cos(a) * 11.5), Math.round(p.base[1] + sin(a) * 11.5), 1) }
  return { title: p.title, w: S, h: S, tiles: tiles.join(''), units, stored: [[6000, 2000], [6000, 2000]] }
}

const PLANS: Record<string, Plan & { blurb: string }> = {
  delta: {
    title: 'Delta d’émeraude', blurb: 'Un fleuve, trois gués. Tenez les passages.', size: 96, seed: 21, base: [17, 17], forest: 0.42,
    paint: (x, y, n) => {
      const d = (x + y - 95) / 1.414 + (n - 0.5) * 7
      if (Math.abs(d) < 6.5) return 'w'
      const e = Math.min(x, y, 95 - x, 95 - y); if (e < 3.2 * n + 0.6) return 'x'
      return n > 0.71 ? 'x' : 'g'
    },
    roads: [[4, [17, 17], [47.5, 47.5]], [3.2, [17, 17], [60, 14], [81, 28]], [3.2, [17, 17], [14, 60], [28, 81]], [2.6, [60, 14], [58, 38], [47, 47]]],
    spots: [[7, 22], [22, 7], [27, 25], [62, 9], [9, 62]], weak: [[38, 46], [46, 30], [30, 60]], rocks: [[34, 14], [14, 34], [48, 22]],
  },
  mesa: {
    title: 'Mesa écarlate', blurb: 'Couloirs étroits entre les falaises : idéal pour l’artillerie.', size: 96, seed: 58, base: [16, 47], forest: 0.2,
    paint: (x, y, n) => {
      const e = Math.min(x, y, 95 - x, 95 - y); if (e < 5 * n + 1) return 'x'
      const ridge = Math.abs(sin(x * 0.085 + 0.4) * 11 + (y < 48 ? 27 : 68) - y); if (x > 26 && x < 69 && ridge < 6.5 * n + 1.8) return 'x'
      return hypot(x - 47.5, y - 47.5) < 7 + n * 3 ? 'x' : n > 0.74 ? 'x' : 'g'
    },
    roads: [[3.6, [16, 47], [34, 40], [47, 36], [62, 40], [79, 48]], [3.4, [16, 47], [22, 14], [47, 11], [73, 14], [79, 48]], [2.4, [30, 38], [33, 14]]],
    spots: [[7, 42], [7, 52], [27, 47], [22, 10], [47, 12]], weak: [[34, 9], [60, 12], [38, 42]], rocks: [[20, 32], [36, 47], [56, 20]],
  },
  caldera: {
    title: 'Caldeira', blurb: 'Un lac de lave et un anneau de points chauds très disputé.', size: 88, seed: 93, base: [15, 72], forest: 0.16,
    paint: (x, y, n) => {
      const d = hypot(x - 43.5, y - 43.5); if (d < 11 + n * 5) return 'w'
      const e = Math.min(x, y, 87 - x, 87 - y); if (e < 3 * n + 0.5) return 'x'
      if (Math.abs(d - 30) < 3.4 * n + 0.6) return 'x'
      return Math.abs(d - 41) < 2.4 && n > 0.52 ? 'w' : n > 0.76 ? 'x' : 'g'
    },
    roads: [[4, [15, 72], [27, 60]], [3.4, [27, 60], [21, 40], [27, 26], [43, 21], [60, 27]], [3, [15, 72], [10, 40], [15, 15], [40, 10], [72, 15]], [2.8, [15, 15], [28, 28]]],
    spots: [[6, 66], [21, 80], [25, 70], [22, 43], [27, 27], [12, 13]], weak: [[36, 21], [9, 40], [33, 64]], rocks: [[8, 56], [30, 78], [20, 20]],
  },
  boreal: {
    title: 'Front boréal', blurb: 'Grande plaine glacée, ouverte à tous les assauts.', size: 104, seed: 137, base: [18, 24], forest: 0.38,
    paint: (x, y, n) => {
      const e = Math.min(x, y, 103 - x, 103 - y); if (e < 3.6 * n + 0.6) return 'x'
      if (hypot(x - 72, y - 24) < 7 + n * 4 || hypot(x - 31, y - 79) < 7 + n * 4) return 'w'
      return n > 0.69 ? 'x' : n < 0.2 ? 'w' : 'g'
    },
    roads: [[5, [18, 24], [40, 42], [51.5, 51.5]], [3.4, [18, 24], [50, 12], [90, 14], [90, 50]], [3.4, [18, 24], [14, 56], [36, 62], [51, 51]]],
    spots: [[8, 20], [14, 34], [28, 16], [50, 11], [13, 58], [90, 12]], weak: [[42, 38], [60, 36], [30, 60]], rocks: [[30, 32], [40, 20], [10, 46]],
  },
  pont: {
    title: 'Le Grand Pont', blurb: 'Deux vastes territoires très riches, un seul pont. Par les airs, tout est permis.', size: 120, seed: 211, base: [20, 28], forest: 0.4,
    paint: (x, y, n) => {
      const v = y - 59.5, bend = smooth(8, 24, Math.abs(v)) // le fleuve ne serpente que loin du pont
      if (Math.abs(v) < 6 && Math.abs(x - 59.5) < 10) return 'r'
      if (Math.abs(x - 59.5 - 7 * bend * sin(v * 0.09)) < 8.5 + bend * (n - 0.3) * 4) return 'w'
      const e = Math.min(x, y, 119 - x, 119 - y); if (e < 3.4 * n + 0.6) return 'x'
      return n > 0.73 ? 'x' : 'g'
    },
    roads: [[4.5, [20, 28], [34, 48], [45, 59.5]], [8, [42, 54], [42, 65]], [3.4, [20, 28], [19, 62], [25, 98]], [3.4, [45, 59.5], [39, 84], [25, 98]], [3, [20, 28], [43, 22]]],
    spots: [[8, 22], [10, 36], [26, 14], [32, 30], [14, 57], [30, 54], [36, 41], [40, 13], [11, 80], [24, 91], [36, 74], [13, 106], [35, 106],
      [16, 9], [20, 45], [6, 47], [40, 50], [22, 66], [7, 69], [42, 69], [16, 87], [40, 83],
      [6, 95], [24, 112], [49, 6], [25, 79], [6, 6], [26, 101], [32, 6], [48, 77], [38, 60], [16, 97], [35, 21], [33, 89], [6, 112], [27, 40], [17, 73], [6, 60], [46, 19], [9, 14]],
    weak: [[43, 27], [28, 68], [42, 93]], rocks: [[36, 20], [12, 46], [24, 46], [24, 62], [37, 64], [16, 71], [31, 84], [22, 104], [40, 99], [8, 94]],
  },
}
export const MAPS: Record<string, { blurb: string; data: MapData }> = Object.fromEntries(Object.entries(PLANS).map(([k, p]) => [k, { blurb: p.blurb, data: buildMap(p) }]))
