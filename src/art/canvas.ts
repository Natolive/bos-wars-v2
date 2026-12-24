// Briques de dessin Canvas 2D : couleurs, dégradés, mémoïsation.

export const PX = 96 // pixels de texture par case

/** Couleurs des camps ; voir `palette` pour leur attribution. */
export const TEAM = ['#2fb8ff', '#ff5436', '#4fd67a', '#1fd1b0', '#b57bff', '#f4e04d', '#ff7ac8', '#dfe6ec', '#a3b13c', '#b07a4c']
export const TEAM_NAME = ['Bleu', 'Rouge', 'Vert', 'Turquoise', 'Violet', 'Jaune', 'Rose', 'Blanc', 'Olive', 'Brun']

export type C = CanvasRenderingContext2D

export function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h)
  return [c, c.getContext('2d')!]
}

export const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

/** k < 0 assombrit, k > 0 éclaircit */
export function shade(hex: string, k: number, a = 1) {
  const c = rgb(hex).map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))
  return `rgba(${c},${a})`
}

/** Mélange deux teintes. */
export function mix(a: string, b: string, k: number) { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('') }

export function rr(c: C, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)) }

export function lin(c: C, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) {
  const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g
}

export function rad(c: C, x: number, y: number, r: number, ...stops: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g
}

export const memo = <T>(f: (...a: any[]) => T) => { const m = new Map<string, T>(); return (...a: any[]) => { const k = a.join(); let v = m.get(k); if (!v) m.set(k, (v = f(...a))); return v } }
