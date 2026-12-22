// Textures des particules et halos.
import { canvas, rad } from './canvas.ts'
import { rng } from '../util/noise.ts'

export function glowTex(r = 64) {
  const [cv, c] = canvas(r * 2, r * 2)
  c.fillStyle = rad(c, r, r, r, 'rgba(255,255,255,1)', 'rgba(255,255,255,.42)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.03)', 'rgba(255,255,255,0)'); c.fillRect(0, 0, r * 2, r * 2)
  return cv
}

export const GLOW = /* @__PURE__ */ (() => { let g: HTMLCanvasElement; return () => (g ??= glowTex()) })()

export function scorchTex() {
  const r = rng(12), [cv, c] = canvas(192, 192)
  for (let i = 0; i < 34; i++) { const a = r() * 6.3, d = r() ** 1.6 * 62, q = 12 + r() * 26; c.fillStyle = rad(c, 96 + Math.cos(a) * d, 96 + Math.sin(a) * d, q, 'rgba(10,8,7,.34)', 'rgba(10,8,7,0)'); c.fillRect(0, 0, 192, 192) }
  return cv
}

export function smokeTex() {
  const r = rng(31), [cv, c] = canvas(128, 128)
  for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = r() * 28, q = 18 + r() * 18; c.fillStyle = rad(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, q, 'rgba(255,255,255,.22)', 'rgba(255,255,255,0)'); c.fillRect(0, 0, 128, 128) }
  return cv
}

export function ringTex() { const [cv, c] = canvas(256, 256); c.beginPath(); c.arc(128, 128, 112, 0, 7); c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,.9)'; c.filter = 'blur(4px)'; c.stroke(); return cv }
