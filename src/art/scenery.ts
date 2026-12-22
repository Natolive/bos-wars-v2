// Décor : arbres, rochers, points chauds.
import { canvas, memo, PX, rad, shade } from './canvas.ts'
import { rng } from '../util/noise.ts'

export const treeArt: (v: number, leaf: string) => HTMLCanvasElement = memo((v: number, leaf: string) => {
  const r = rng(v * 977 + 5), S = 250, [cv, c] = canvas(S, S); c.translate(S / 2, S / 2)
  c.save(); c.filter = 'blur(9px)'; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(20, 26, 66, 58, 0.5, 0, 7); c.fill(); c.restore()
  const n = 7 + (v % 3), blobs: [number, number, number, number][] = [] // feuillage en couches, du bas sombre vers le haut clair
  for (let l = 0; l < 3; l++) for (let i = 0; i < n - l * 2; i++) {
    const a = (i / (n - l * 2)) * 6.283 + r() * 0.7 + l, d = (46 - l * 17) * (0.8 + r() * 0.4)
    blobs.push([Math.cos(a) * d - l * 5, Math.sin(a) * d - l * 9, 33 - l * 4 + r() * 9, l])
  }
  for (const [x, y, q, l] of blobs) {
    c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, d = q * (0.86 + r() * 0.26); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) } c.closePath()
    c.fillStyle = rad(c, x - q * 0.4, y - q * 0.5, q * 1.7, shade(leaf, 0.02 + l * 0.16), shade(leaf, -0.42 + l * 0.14), shade(leaf, -0.72 + l * 0.12)); c.fill()
  }
  for (let i = 0; i < 46; i++) { const a = r() * 6.3, d = r() * 58; c.fillStyle = shade(leaf, 0.3 + r() * 0.3, 0.32); c.beginPath(); c.arc(Math.cos(a) * d - 8, Math.sin(a) * d - 14, 2 + r() * 3, 0, 7); c.fill() }
  return cv
})

export const rockArt: (v: number, big: boolean) => HTMLCanvasElement = memo((v: number, big: boolean) => {
  const r = rng(v * 313 + 9), S = big ? PX * 5 : 170, [cv, c] = canvas(S, S); c.translate(S / 2, S / 2)
  const one = (x: number, y: number, q: number) => {
    c.save(); c.filter = 'blur(6px)'; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x + q * 0.3, y + q * 0.35, q, q * 0.8, 0, 0, 7); c.fill(); c.restore()
    const p = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283 + r() * 0.4, d = q * (0.78 + r() * 0.35); return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.88] })
    const tx = x - q * 0.12, ty = y - q * 0.28
    p.forEach((a, i) => { const b = p[(i + 1) % 8], l = Math.cos(Math.atan2((a[1] + b[1]) / 2 - y, (a[0] + b[0]) / 2 - x) + 2.2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(tx, ty); c.closePath(); c.fillStyle = shade('#6b615c', l * 0.42); c.fill(); c.strokeStyle = shade('#6b615c', l * 0.42); c.lineWidth = 1.5; c.stroke() })
    c.save(); c.shadowColor = '#ff6a1f'; c.shadowBlur = 12; c.strokeStyle = '#ffa04d'; c.lineWidth = q * 0.07; c.lineJoin = 'round' // veines de magma
    for (let i = 0; i < 3; i++) { const e = p[Math.floor(r() * 8)]; c.beginPath(); c.moveTo(tx, ty); c.lineTo((tx + e[0]) / 2 + (r() - 0.5) * q * 0.3, (ty + e[1]) / 2 + (r() - 0.5) * q * 0.3); c.lineTo(tx + (e[0] - tx) * 0.86, ty + (e[1] - ty) * 0.86); c.stroke() }
    c.restore()
  }
  if (big) for (let i = 0; i < 9; i++) one(((i % 3) - 1) * 112 + r() * 34, (((i / 3) | 0) - 1) * 112 + r() * 34, 48 + r() * 24)
  else one(0, 0, 52)
  return cv
})

export const hotspotArt: (weak: boolean) => HTMLCanvasElement = memo((weak: boolean) => {
  const r = rng(weak ? 3 : 8), S = PX * 3, [cv, c] = canvas(S, S); c.translate(S / 2, S / 2); const R = weak ? 62 : 86
  c.fillStyle = rad(c, 0, 0, R * 1.6, 'rgba(20,8,4,.9)', 'rgba(24,12,8,.7)', 'rgba(24,12,8,0)'); c.beginPath(); c.arc(0, 0, R * 1.6, 0, 7); c.fill()
  c.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, d = R * (0.68 + r() * 0.25); c.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.9) } c.closePath()
  c.save(); c.shadowColor = '#ff5a12'; c.shadowBlur = 30; c.fillStyle = rad(c, 0, 0, R, '#fff0b0', weak ? '#e8641c' : '#ff8a24', '#7d1d05'); c.fill(); c.restore()
  c.strokeStyle = '#1c0d08'; c.lineWidth = 9; c.stroke()
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = r() * R * 0.5; c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, 8 + r() * 12, 5 + r() * 7, a, 0, 7); c.fillStyle = 'rgba(60,16,6,.75)'; c.fill() }
  return cv
})
