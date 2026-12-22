// Formes réutilisées par les bâtiments et les véhicules. Lumière en haut à gauche.
import { type C, canvas, lin, mix, rr, shade } from './canvas.ts'

export const HULL = '#77828f', DARK = '#48515c', PALE = '#a4adb6', SAND = '#8c8474'

/** Volume : façade sud sombre + toit biseauté, décalé vers le haut de `z`. */
export function box(c: C, x: number, y: number, w: number, h: number, z: number, col: string, r = 8) {
  rr(c, x, y, w, h, r); c.fillStyle = lin(c, 0, y + h - z, 0, y + h, shade(col, -0.45), shade(col, -0.72)); c.fill()
  y -= z
  rr(c, x, y, w, h, r); c.fillStyle = lin(c, x, y, x + w, y + h, shade(col, 0.22), col, shade(col, -0.22)); c.fill()
  rr(c, x + 1.5, y + 1.5, w - 3, h - 3, r - 1); c.strokeStyle = lin(c, x, y, x + w * 0.4, y + h, shade(col, 0.6, 0.9), shade(col, 0.1, 0.1), shade(col, -0.5, 0.6)); c.lineWidth = 3; c.stroke()
}

export function drum(c: C, x: number, y: number, r: number, z: number, col: string) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI); c.lineTo(x - r, y - z); c.arc(x, y - z, r, Math.PI, 0, true); c.closePath()
  c.fillStyle = lin(c, x - r, 0, x + r, 0, shade(col, -0.25), shade(col, -0.45), shade(col, -0.75)); c.fill()
  y -= z
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = lin(c, x - r, y - r, x + r, y + r, shade(col, 0.35), col, shade(col, -0.3)); c.fill()
  c.lineWidth = 3; c.strokeStyle = shade(col, 0.45, 0.7); c.stroke()
}

export function lamp(c: C, x: number, y: number, w: number, h: number, col: string, glow = 14) {
  c.save(); c.shadowColor = col; c.shadowBlur = glow; rr(c, x, y, w, h, 3); c.fillStyle = shade(col, 0.45); c.fill(); c.fill(); c.restore()
}

export function vents(c: C, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const yy = y + (i * h) / n
    rr(c, x, yy, w, (h / n) * 0.6, 2); c.fillStyle = 'rgba(8,12,18,.75)'; c.fill()
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, yy + (h / n) * 0.6, w, 1.5)
  }
}

export function hazard(c: C, x: number, y: number, w: number, h: number) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#e9b13a'; c.fillRect(x, y, w, h)
  c.fillStyle = '#1b1d21'; for (let i = -h; i < w + h; i += 18) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + 9, y + h); c.lineTo(x + i + 9 + h, y); c.lineTo(x + i + h, y); c.fill() }
  c.restore()
}

export function castShadow(c: C, x: number, y: number, w: number, h: number, z: number) {
  c.save(); c.filter = 'blur(6px)'; c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath()
  c.moveTo(x, y + h); c.lineTo(x + z, y + h + z * 0.6); c.lineTo(x + w + z, y + h + z * 0.6); c.lineTo(x + w + z, y + z * 0.4); c.lineTo(x + w, y); c.fill(); c.restore()
}

export function fan(r: number, blades: number, col: string) {
  const [cv, c] = canvas(r * 2 + 4, r * 2 + 4); c.translate(r + 2, r + 2)
  for (let i = 0; i < blades; i++) {
    c.rotate((Math.PI * 2) / blades); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.5, -r * 0.42, r * 0.95, -r * 0.1); c.quadraticCurveTo(r * 0.5, r * 0.02, 0, 0)
    c.fillStyle = lin(c, 0, 0, r, 0, shade(col, -0.2), shade(col, 0.3)); c.fill()
  }
  c.beginPath(); c.arc(0, 0, r * 0.2, 0, 7); c.fillStyle = shade(col, 0.4); c.fill()
  return cv
}

export function gun(len: number, bore: number, team: string, twin: boolean, body: number): HTMLCanvasElement {
  const s = (len + body) * 2 + 20, [cv, c] = canvas(s, s); c.translate(s / 2, s / 2)
  for (const o of twin ? [-bore * 1.1, bore * 1.1] : [0]) {
    rr(c, body * 0.4, o - bore / 2, len, bore, 3); c.fillStyle = lin(c, 0, o - bore / 2, 0, o + bore / 2, '#c3ccd4', '#5b6570', '#23282e'); c.fill()
    rr(c, body * 0.4 + len - bore, o - bore * 0.75, bore * 1.3, bore * 1.5, 3); c.fillStyle = '#2a3037'; c.fill()
  }
  c.beginPath(); c.moveTo(-body, -body * 0.55); c.lineTo(-body * 0.5, -body); c.lineTo(body * 0.55, -body * 0.8); c.lineTo(body, -body * 0.3); c.lineTo(body, body * 0.3); c.lineTo(body * 0.55, body * 0.8); c.lineTo(-body * 0.5, body); c.lineTo(-body, body * 0.55); c.closePath()
  c.fillStyle = lin(c, -body, -body, body, body, shade(mix(HULL, team, 0.3), 0.5), mix(HULL, team, 0.3), shade(mix(HULL, team, 0.3), -0.4)); c.fill(); c.strokeStyle = 'rgba(10,14,20,.55)'; c.lineWidth = 2; c.stroke()
  rr(c, -body * 0.62, -body * 0.32, body * 0.75, body * 0.64, 5); c.fillStyle = team; c.fill()
  c.beginPath(); c.arc(-body * 0.15, 0, body * 0.2, 0, 7); c.fillStyle = 'rgba(8,12,18,.6)'; c.fill()
  return cv
}

export function plate(c: C, pts: number[], col: string) {
  c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath()
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]) }
  c.fillStyle = lin(c, x0, y0, x0 + (x1 - x0) * 0.3, y1, shade(col, 0.42), col, shade(col, -0.38)); c.fill()
  c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke()
}

export function tracks(c: C, l: number, y: number, w: number) {
  for (const s of [-1, 1]) {
    rr(c, -l, s * y - w / 2, l * 2, w, w * 0.4); c.fillStyle = lin(c, 0, s * y - w / 2, 0, s * y + w / 2, '#4b525a', '#23282d', '#101316'); c.fill()
    c.fillStyle = 'rgba(255,255,255,.13)'; for (let x = -l + 5; x < l - 4; x += 9) c.fillRect(x, s * y - w / 2 + 2, 3, w - 4)
  }
}

export function wheels(c: C, xs: number[], y: number) { for (const x of xs) for (const s of [-1, 1]) { rr(c, x - 13, s * y - 8, 26, 16, 5); c.fillStyle = '#1a1e22'; c.fill(); rr(c, x - 8, s * y - 3, 16, 3, 1); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill() } }

/** Toile carrée centrée sur l'origine. */
export function unit(size: number, draw: (c: C) => void): HTMLCanvasElement {
  const [cv, c] = canvas(size, size); c.translate(size / 2, size / 2); draw(c); return cv
}

export function rotor(r: number, n: number) {
  return unit(r * 2 + 6, c => {
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = 'rgba(200,220,235,.09)'; c.fill()
    for (let i = 0; i < n; i++) { c.rotate((Math.PI * 2) / n); rr(c, 0, -4, r, 8, 4); c.fillStyle = 'rgba(30,36,42,.8)'; c.fill() }
    c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fillStyle = '#c9d2da'; c.fill()
  })
}
