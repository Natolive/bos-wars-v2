// Sol, falaises et liquides, générés par bruit.
import type { Biome } from './biomes.ts'
import { canvas, lin, rgb, shade } from './canvas.ts'
import { noise, rng, smooth } from '../util/noise.ts'

export function terrain(w: number, h: number, tiles: string, b: Biome): HTMLCanvasElement {
  // Pixels par case : moins sur les très grandes cartes, pour borner la mémoire et le temps de dessin.
  const R = Math.min(w > 80 ? 18 : 24, Math.floor(Math.sqrt(6e6 / (w * h)))), W = w * R, H = h * R
  const [cv, c] = canvas(W, H), img = c.createImageData(W, H), px = img.data
  const [g0, g1, g2] = b.ground.map(rgb), cl = rgb(b.cliff)
  const at = (x: number, y: number, t: string) => tiles[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))] === t ? 1 : 0
  const field = (t: string) => { const f = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = at(x, y, t); return f }
  const FX = field('x'), FW = field('w')
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === 'r') FW[i] = 1 // l'eau coule sous le pont
  const sample = (f: Float32Array, x: number, y: number) => {
    x -= 0.5; y -= 0.5; const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi
    const X0 = Math.min(w - 1, Math.max(0, xi)), X1 = Math.min(w - 1, Math.max(0, xi + 1)), Y0 = Math.min(h - 1, Math.max(0, yi)) * w, Y1 = Math.min(h - 1, Math.max(0, yi + 1)) * w
    return (f[Y0 + X0] * (1 - u) + f[Y0 + X1] * u) * (1 - v) + (f[Y1 + X0] * (1 - u) + f[Y1 + X1] * u) * v
  }
  const height = new Float32Array(W * H), rock = new Float32Array(W * H), wet = new Float32Array(W * H)
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) {
    const x = k / R, y = j / R
    const wx = x + (noise(x * 1.3, y * 1.3) - 0.5) * 0.9, wy = y + (noise(x * 1.3 + 77, y * 1.3 + 31) - 0.5) * 0.9 // bords irréguliers
    const s = smooth(0.36, 0.62, sample(FX, wx, wy)), l = smooth(0.3, 0.62, sample(FW, wx, wy))
    rock[i] = s; wet[i] = l * (1 - s)
    const fine = noise(x * 5, y * 5) * 0.6 + noise(x * 11, y * 11) * 0.4
    height[i] = noise(x * 0.35, y * 0.35) * 0.9 + fine * 0.22 + s * (1.1 + noise(x * 1.1, y * 1.1) * 1.5 + noise(x * 3.1, y * 3.1) * 0.7) - l * 0.9
  }
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) {
    const x = k / R, y = j / R
    const dx = height[k ? i - 1 : i] - height[k < W - 1 ? i + 1 : i], dy = height[j ? i - W : i] - height[j < H - 1 ? i + W : i]
    const lit = 0.96 + (-dx - dy) * (R / 24) * 1.25
    const m = smooth(0.35, 0.7, noise(x * 0.22, y * 0.22) * 0.65 + noise(x * 0.9, y * 0.9) * 0.35), q = smooth(0.52, 0.76, noise(x * 0.5 + 90, y * 0.5 + 9) * 0.7 + noise(x * 2.7, y * 2.7) * 0.3)
    const s = rock[i], l = wet[i], strat = 0.9 + 0.2 * noise(x * 0.8, height[i] * 5)
    const grain = 0.93 + noise(x * 17, y * 17) * 0.14, shore = smooth(0.02, 0.5, l), burn = b.lava ? 1 - shore * 0.65 : 1 - shore * 0.35
    // ombre portée des falaises vers le bas à droite
    const back = Math.max(0, i - Math.round(R * 0.5) * (W + 1)), sh = 1 - 0.42 * Math.max(0, rock[back] - s)
    for (let n = 0; n < 3; n++) {
      let v = g0[n] + (g1[n] - g0[n]) * m; v += (g2[n] - v) * q * 0.85
      v += (cl[n] * strat - v) * s
      v *= Math.min(1.75, Math.max(0.35, lit)) * grain * burn * sh
      if (b.lava) v += [150, 48, 6][n] * smooth(0.12, 0.72, l) * (1 - s)
      px[i * 4 + n] = v
    }
    px[i * 4 + 3] = 255 * (1 - smooth(0.5, 0.86, l))
  }
  c.putImageData(img, 0, 0)
  // Détails semés : touffes, cailloux, fissures.
  const r = rng(w * 7 + 3), sunny = shade(b.ground[1], 0.28), deep = shade(b.ground[2], -0.4)
  for (let n = 0; n < w * h * 2.2; n++) {
    const x = r() * W, y = r() * H, i = (y | 0) * W + (x | 0); if (rock[i] > 0.05 || wet[i] > 0.08) continue
    if (noise((x / R) * 0.45 + 60, (y / R) * 0.45) < 0.35 + r() * 0.45) continue // par bosquets
    const kind = r(), q = R * (0.05 + r() * 0.09)
    if (kind < 0.72 && !b.lava) { // touffe
      c.lineWidth = R * 0.045; c.lineCap = 'round'
      for (let k = 0; k < 5; k++) { const a = -1.57 + (k - 2) * 0.42 + (r() - 0.5) * 0.3; c.strokeStyle = k % 2 ? sunny : deep; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * q * 2, y + Math.sin(a) * q * 2); c.stroke() }
    } else if (kind < 0.965) { // caillou
      c.globalAlpha = 0.5; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + q * 0.4, y + q * 0.45, q, q * 0.75, 0, 0, 7); c.fill()
      c.globalAlpha = 0.9; c.fillStyle = lin(c, x - q, y - q, x + q, y + q, shade(b.cliff, 0.35), shade(b.cliff, -0.35)); c.beginPath(); c.ellipse(x, y, q, q * 0.78, r() * 3, 0, 7); c.fill()
    } else { // fissure
      c.globalAlpha = 0.4; c.strokeStyle = b.lava ? '#ff6a1f' : deep; c.lineWidth = R * 0.05; let a = r() * 6.3, u = x, v = y; c.beginPath(); c.moveTo(u, v); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.2; u += Math.cos(a) * R * 0.3; v += Math.sin(a) * R * 0.3; c.lineTo(u, v) } c.stroke()
    }
  }
  c.globalAlpha = 1
  return cv
}

/** Motifs d'eau ou de lave, raccordables, à faire défiler. */
export function liquid(lava: boolean, layer: number): HTMLCanvasElement {
  const S = 512, [cv, c] = canvas(S, S), img = c.createImageData(S, S), P = 8
  for (let j = 0, i = 0; j < S; j++) for (let k = 0; k < S; k++, i += 4) {
    const x = (k / S) * P + layer * 32, y = (j / S) * P
    const a = noise(x, y, P) * 0.6 + noise(x * 2, y * 2, P * 2) * 0.4, r = 1 - Math.abs(noise(x * 2 + a * 0, y * 2, P * 2) + noise(x * 4, y * 4, P * 4) * 0.5 - 0.75) * 2 // crêtes
    const e = Math.max(0, r) ** (layer ? 9 : 4)
    const col = lava
      ? layer ? [255, 190, 90, e * 190] : [95 + a * 150 + e * 90, 14 + a * 60 + e * 95, 6 + e * 24, 255]
      : layer ? [200, 240, 255, e * 105] : [12 + a * 22, 62 + a * 52, 84 + a * 62, 255]
    for (let n = 0; n < 4; n++) img.data[i + n] = col[n]
  }
  c.putImageData(img, 0, 0)
  return cv
}
