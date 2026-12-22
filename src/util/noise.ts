export const rng = (seed: number) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647 }
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const N = 256, table = (() => { const r = rng(4242), t = new Float32Array(N * N); for (let i = 0; i < t.length; i++) t[i] = r(); return t })()
/** Bruit de valeur, périodique toutes les `p` unités (p puissance de 2). */
export function noise(x: number, y: number, p = N) {
  const xi = Math.floor(x), yi = Math.floor(y), m = p - 1; let u = x - xi, v = y - yi
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
  const x0 = xi & m, x1 = (xi + 1) & m, y0 = (yi & m) * N, y1 = ((yi + 1) & m) * N
  const a = table[y0 + x0], b = table[y0 + x1], c = table[y1 + x0], d = table[y1 + x1]
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v
}
