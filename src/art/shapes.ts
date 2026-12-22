// Formes réutilisées par les bâtiments et les véhicules. Lumière en haut à gauche.
import { type C, canvas, lin, mix, rad, rr, shade } from './canvas.ts'
import { rng } from '../util/noise.ts'

export const HULL = '#77828f', DARK = '#48515c', PALE = '#a4adb6', SAND = '#8c8474'

/** Volume : façade sud sombre + toit biseauté, décalé vers le haut de `z`. */
export function box(c: C, x: number, y: number, w: number, h: number, z: number, col: string, r = 8) {
  rr(c, x, y, w, h, r); c.fillStyle = lin(c, 0, y + h - z, 0, y + h, shade(col, -0.45), shade(col, -0.72)); c.fill()
  if (z > 18) { // joints verticaux de la façade
    c.fillStyle = 'rgba(0,0,0,.28)'; for (let i = x + r + 14; i < x + w - r - 6; i += 26) c.fillRect(i, y + h - z + 5, 2, z - 9)
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = x + r + 16; i < x + w - r - 6; i += 26) c.fillRect(i, y + h - z + 5, 1.5, z - 9)
  }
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
  if (r > 34) bolts(c, x, y, r - 7, Math.round(r / 5))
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
  const hull = mix(HULL, team, 0.3), x0 = body * 0.4
  for (const o of twin ? [-bore * 1.1, bore * 1.1] : [0]) {
    const metal = lin(c, 0, o - bore / 2, 0, o + bore / 2, '#d3dbe2', '#66717c', '#20252b')
    rr(c, x0, o - bore / 2, len, bore, 3); c.fillStyle = metal; c.fill()
    // manchon, bagues et frein de bouche ajouré
    rr(c, x0 + len * 0.2, o - bore * 0.68, len * 0.3, bore * 1.36, 3); c.fillStyle = metal; c.fill()
    c.fillStyle = 'rgba(0,0,0,.4)'; for (const k of [0.2, 0.5, 0.72]) c.fillRect(x0 + len * k, o - bore * 0.6, 2, bore * 1.2)
    const mx = x0 + len - bore, mw = bore * 1.5
    rr(c, mx, o - bore * 0.8, mw, bore * 1.6, 3); c.fillStyle = lin(c, 0, o - bore, 0, o + bore, '#525c66', '#262c32'); c.fill()
    c.fillStyle = '#0b0e12'; for (const k of [0.25, 0.6]) c.fillRect(mx + mw * k, o - bore * 0.55, Math.max(2, bore * 0.16), bore * 1.1)
  }
  const shape = (k: number) => { c.beginPath(); for (const [x, y] of [[-1, -0.55], [-0.5, -1], [0.55, -0.8], [1, -0.3], [1, 0.3], [0.55, 0.8], [-0.5, 1], [-1, 0.55]]) c.lineTo(x * body * k, y * body * k); c.closePath() }
  shape(1); c.fillStyle = lin(c, -body, -body, body, body, shade(hull, 0.5), hull, shade(hull, -0.45)); c.fill(); c.strokeStyle = 'rgba(10,14,20,.7)'; c.lineWidth = 2; c.stroke()
  shape(0.8); c.fillStyle = lin(c, -body, -body, body, body, shade(hull, 0.3), shade(hull, 0.05), shade(hull, -0.25)); c.fill(); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.stroke()
  rr(c, -body * 0.66, -body * 0.3, body * 0.42, body * 0.6, 4); c.fillStyle = team; c.fill()
  // tourelleau, épiscope et boulons
  c.beginPath(); c.arc(body * 0.12, 0, body * 0.29, 0, 7); c.fillStyle = rad(c, body * 0.04, -body * 0.08, body * 0.32, shade(hull, 0.45), shade(hull, -0.35)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.7)'; c.lineWidth = 1.5; c.stroke()
  rr(c, body * 0.2, -body * 0.13, body * 0.14, body * 0.26, 2); c.fillStyle = '#9fe8ff'; c.fill()
  for (const [x, y] of [[-0.72, -0.52], [-0.72, 0.52], [0.5, -0.56], [0.5, 0.56]]) { c.beginPath(); c.arc(x * body, y * body, Math.max(1.4, body * 0.045), 0, 7); c.fillStyle = 'rgba(12,16,22,.65)'; c.fill() }
  grime(cv)
  return cv
}

export function plate(c: C, pts: number[], col: string) {
  c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath()
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]) }
  c.fillStyle = lin(c, x0, y0, x0 + (x1 - x0) * 0.3, y1, shade(col, 0.42), col, shade(col, -0.38)); c.fill()
  c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke()
}

/** Chenilles ; `phase` (0 à 1) fait défiler les patins d'un cran. */
export function tracks(c: C, l: number, y: number, w: number, phase = 0) {
  for (const s of [-1, 1]) {
    const top = s * y - w / 2
    rr(c, -l, top, l * 2, w, w * 0.4); c.fillStyle = lin(c, 0, top, 0, top + w, '#4b525a', '#23282d', '#0d0f12'); c.fill()
    c.save(); c.clip()
    for (let x = -l - phase * 9; x < l + 9; x += 9) {
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x, top, 2.5, w)
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + 2.5, top + 2, 2, w - 4)
    }
    c.restore()
    // garde-boue et ses attaches
    rr(c, -l + 6, s > 0 ? top - 1 : top + w - 5, l * 2 - 12, 6, 2); c.fillStyle = 'rgba(120,132,144,.85)'; c.fill()
    c.fillStyle = 'rgba(8,12,18,.6)'; for (let x = -l + 14; x < l - 10; x += 22) c.fillRect(x, s > 0 ? top : top + w - 4, 3, 4)
  }
}

export function wheels(c: C, xs: number[], y: number) {
  for (const x of xs) for (const s of [-1, 1]) {
    rr(c, x - 13, s * y - 8, 26, 16, 5); c.fillStyle = lin(c, 0, s * y - 8, 0, s * y + 8, '#3a4047', '#15181c'); c.fill()
    c.fillStyle = 'rgba(0,0,0,.6)'; for (let i = -10; i < 12; i += 5) c.fillRect(x + i, s * y - 8, 1.6, 16)
    rr(c, x - 7, s * y - 2.5, 14, 5, 2); c.fillStyle = 'rgba(190,202,212,.45)'; c.fill()
  }
}

/** Couronne de boulons. */
export function bolts(c: C, x: number, y: number, r: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
    c.beginPath(); c.arc(px, py, 2.6, 0, 7); c.fillStyle = 'rgba(10,14,20,.6)'; c.fill()
    c.beginPath(); c.arc(px - 0.7, py - 0.7, 1.3, 0, 7); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill()
  }
}

/** Joints de tôle et rivets sur une surface plane. */
export function panels(c: C, x: number, y: number, w: number, h: number, cols: number, rows: number) {
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    c.lineWidth = 2; c.strokeStyle = 'rgba(6,10,16,.34)'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke()
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.17)'; c.beginPath(); c.moveTo(x0 + 1.5, y0 + 1.5); c.lineTo(x1 + 1.5, y1 + 1.5); c.stroke()
  }
  for (let i = 1; i < cols; i++) line(x + (w * i) / cols, y, x + (w * i) / cols, y + h)
  for (let j = 1; j < rows; j++) line(x, y + (h * j) / rows, x + w, y + (h * j) / rows)
  c.fillStyle = 'rgba(8,12,18,.45)'
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]])
    c.fillRect(x + (w * (i + u)) / cols + (u ? -8 : 6), y + (h * (j + v)) / rows + (v ? -8 : 6), 2.5, 2.5)
}

/** Tuyau passant par les points donnés, avec ses colliers. */
export function pipe(c: C, pts: number[], w: number, col: string) {
  const path = (dy: number) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i] + dy, pts[i + 1] + dy) }
  c.save(); c.lineJoin = 'round'
  for (const [off, width, color] of [[w * 0.5, w, 'rgba(0,0,0,.3)'], [0, w, shade(col, -0.55)], [-w * 0.05, w * 0.72, col], [-w * 0.18, w * 0.22, shade(col, 0.55)]] as const) { path(off); c.lineWidth = width; c.strokeStyle = color; c.stroke() }
  for (let i = 0; i < pts.length; i += 2) { c.beginPath(); c.arc(pts[i], pts[i + 1], w * 0.68, 0, 7); c.fillStyle = shade(col, -0.3); c.fill(); c.beginPath(); c.arc(pts[i] - w * 0.12, pts[i + 1] - w * 0.12, w * 0.4, 0, 7); c.fillStyle = shade(col, 0.2); c.fill() }
  c.restore()
}

/** Rangée de fenêtres éclairées, à poser sur une façade. */
export function windows(c: C, x: number, y: number, w: number, h: number, n: number, col = '#ffdf9a') {
  const step = w / n
  for (let i = 0; i < n; i++) {
    rr(c, x + i * step, y, step * 0.66, h, 2); c.fillStyle = '#0b1016'; c.fill()
    if ((i * 7) % 5 === 1) continue // une pièce éteinte de temps en temps
    rr(c, x + i * step + 1.5, y + 1.5, step * 0.66 - 3, h - 3, 1); c.fillStyle = lin(c, 0, y, 0, y + h, shade(col, 0.4), col); c.fill()
  }
}

/** Verrière à montants. */
export function skylight(c: C, x: number, y: number, w: number, h: number, n: number) {
  rr(c, x - 4, y - 4, w + 8, h + 8, 5); c.fillStyle = 'rgba(14,20,27,.85)'; c.fill()
  rr(c, x, y, w, h, 3); c.fillStyle = lin(c, x, y, x + w, y + h, '#bff0ff', '#4d9cbd', '#1d4a60', '#5fb0d0'); c.fill()
  c.fillStyle = 'rgba(14,20,27,.8)'; for (let i = 1; i < n; i++) c.fillRect(x + (w * i) / n - 1.5, y, 3, h)
  c.fillRect(x, y + h / 2 - 1, w, 2)
}

/** Bloc de climatisation sur un toit. */
export function aircon(c: C, x: number, y: number, s: number) {
  box(c, x, y, s, s, 9, '#8b96a0', 4)
  c.beginPath(); c.arc(x + s / 2, y + s / 2 - 9, s * 0.34, 0, 7); c.fillStyle = '#12171d'; c.fill()
  c.strokeStyle = 'rgba(210,220,228,.55)'; c.lineWidth = 1.5; for (const k of [0.12, 0.22, 0.32]) { c.beginPath(); c.arc(x + s / 2, y + s / 2 - 9, s * k, 0, 7); c.stroke() }
}

export function hatch(c: C, x: number, y: number, r: number, col = HULL) {
  c.beginPath(); c.arc(x + 1.5, y + 2, r, 0, 7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill()
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = lin(c, x - r, y - r, x + r, y + r, shade(col, 0.4), shade(col, -0.35)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 1.5; c.stroke()
  c.fillStyle = 'rgba(8,12,18,.6)'; c.fillRect(x - r * 0.5, y - 1.2, r, 2.4)
}

export function crate(c: C, x: number, y: number, w: number, h: number, col: string) {
  box(c, x, y, w, h, 12, col, 3)
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.strokeRect(x + 5, y - 7, w - 10, h - 10)
  c.beginPath(); c.moveTo(x + 5, y - 7); c.lineTo(x + w - 5, y + h - 17); c.stroke()
}

export function barrel(c: C, x: number, y: number, col: string) {
  drum(c, x, y, 11, 15, col); c.beginPath(); c.arc(x, y - 15, 6, 0, 7); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke()
}

/** Mât fin vu de dessus en perspective, avec un feu au sommet. */
export function mast(c: C, x: number, y: number, h: number, col: string) {
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + h * 0.6, y + h * 0.35); c.stroke()
  c.strokeStyle = '#cfd7de'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke()
  c.lineWidth = 2; for (const k of [0.5, 0.75]) { c.beginPath(); c.moveTo(x - 6, y - h * k); c.lineTo(x + 6, y - h * k); c.stroke() }
  lamp(c, x - 3, y - h - 5, 6, 6, col, 10)
}

let grunge: HTMLCanvasElement | undefined
/** Patine : taches, coulures et rayures, limitées à ce qui est déjà dessiné. */
export function grime(cv: HTMLCanvasElement) {
  if (!grunge) {
    const [g, k] = canvas(256, 256), r = rng(77); grunge = g
    for (let i = 0; i < 60; i++) { const x = r() * 256, y = r() * 256, q = 10 + r() * 34; k.fillStyle = rad(k, x, y, q, `rgba(${i % 3 ? '14,12,10' : '255,250,240'},${0.03 + r() * 0.07})`, 'rgba(0,0,0,0)'); k.fillRect(x - q, y - q, q * 2, q * 2) }
    for (let i = 0; i < 2600; i++) { k.fillStyle = r() < 0.6 ? `rgba(0,0,0,${r() * 0.17})` : `rgba(255,255,255,${r() * 0.09})`; k.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1 + r() * 1.6) }
    for (let i = 0; i < 70; i++) { k.fillStyle = `rgba(16,12,9,${0.04 + r() * 0.1})`; k.fillRect(r() * 256, r() * 256, 1 + r() * 2, 8 + r() * 34) } // coulures
    for (let i = 0; i < 34; i++) { const x = r() * 256, y = r() * 256; k.strokeStyle = `rgba(255,255,255,${0.07 + r() * 0.14})`; k.lineWidth = 0.8; k.beginPath(); k.moveTo(x, y); k.lineTo(x + r() * 22 - 11, y + r() * 9); k.stroke() }
  }
  const c = cv.getContext('2d')!
  c.save(); c.resetTransform(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.createPattern(grunge, 'repeat')!; c.fillRect(0, 0, cv.width, cv.height); c.restore()
}

/** Toile carrée centrée sur l'origine. */
export function unit(size: number, draw: (c: C) => void): HTMLCanvasElement {
  const [cv, c] = canvas(size, size); c.translate(size / 2, size / 2); draw(c); grime(cv); return cv
}

export function rotor(r: number, n: number) {
  return unit(r * 2 + 6, c => {
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = 'rgba(200,220,235,.09)'; c.fill()
    for (let i = 0; i < n; i++) { c.rotate((Math.PI * 2) / n); rr(c, 0, -4, r, 8, 4); c.fillStyle = 'rgba(30,36,42,.8)'; c.fill() }
    c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fillStyle = '#c9d2da'; c.fill()
  })
}
