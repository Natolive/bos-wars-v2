// Bâtiments, vus de dessus légèrement inclinés. Une fonction de dessin par type.
import { type C, canvas, lin, memo, mix, PX, rad, rr, TEAM } from './canvas.ts'
import { GLOW } from './effects.ts'
import { aircon, barrel, bolts, box, castShadow, crate, DARK, drum, fan, grime, hatch, hazard, HULL, lamp, mast, PALE, panels, pipe, plate, SAND, skylight, unit, vents, windows } from './shapes.ts'
import { DEFS } from '../data/units.ts'

export interface Part { tex: HTMLCanvasElement; x: number; y: number; spin?: number; pulse?: number; aim?: boolean; add?: boolean; tint?: string; scale?: number }

/** Endroit où l'unité en production apparaît ; `arms` : bras robotisés autour d'elle. */
export interface BaySpot { x: number; y: number; r: number; arms?: boolean }

/** Canon mobile, dessiné sous la tourelle ; `y` et `muzzle` : axe et bouche, en pixels de texture. */
export interface Barrel { frames: HTMLCanvasElement[]; y: number; muzzle: number }

export interface Art { tex: HTMLCanvasElement; w: number; h: number; parts: Part[]; turret?: HTMLCanvasElement; barrels?: Barrel[]; height: number; bay?: BaySpot; chimney?: { x: number; y: number } }

/** Marge d'une case autour de l'emprise, pour les ombres et la hauteur. */
function site(type: string, slab = true): [HTMLCanvasElement, C, number, number] {
  const [w, h] = DEFS[type].size
  const [cv, c] = canvas((w + 2) * PX, (h + 2) * PX); c.translate(PX, PX)
  const W = w * PX, H = h * PX
  if (slab) {
    c.save(); c.filter = 'blur(12px)'; c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, 10, 14, W + 6, H + 8, 20); c.fill(); c.restore()
    rr(c, 4, 4, W - 8, H - 8, 16); c.fillStyle = lin(c, 0, 0, W, H, '#59616a', '#454c55'); c.fill()
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.stroke()
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.beginPath()
    for (let x = PX; x < W; x += PX) { c.moveTo(x, 6); c.lineTo(x, H - 6) }
    for (let y = PX; y < H; y += PX) { c.moveTo(6, y); c.lineTo(W - 6, y) }
    c.stroke()
  }
  return [cv, c, W, H]
}

type Draw = (team: string) => Art

const art = (tex: HTMLCanvasElement, W: number, H: number, height: number, parts: Part[] = [], more: Partial<Art> = {}): Art => { grime(tex); return { tex, w: W / PX, h: H / PX, height, parts, ...more } }

const BUILDINGS: Record<string, Draw> = {
  vault: team => {
    const [cv, c, W, H] = site('vault')
    castShadow(c, 40, 40, W - 80, H - 80, 60)
    for (const [x, y] of [[26, 26], [W - 126, 26], [26, H - 126], [W - 126, H - 126]]) { box(c, x, y, 100, 100, 26, DARK, 14); panels(c, x + 8, y - 18, 84, 84, 2, 2); hatch(c, x + 50, y + 34, 15, DARK); lamp(c, x + 36, y + 6, 28, 7, team) }
    for (const x of [44, W - 44]) pipe(c, [x, 130, x, H - 130], 14, '#8d6f45')
    box(c, 62, 62, W - 124, H - 124, 50, HULL, 34); panels(c, 74, 26, W - 148, H - 150, 6, 6)
    box(c, 116, 104, W - 232, H - 236, 26, PALE, 28); panels(c, 130, 90, W - 260, H - 264, 4, 4)
    aircon(c, 136, H - 194, 40); aircon(c, W - 176, H - 194, 40); mast(c, 150, 118, 46, '#ff5a4a'); mast(c, W - 150, 118, 34, team)
    // porte blindée au sud
    rr(c, W / 2 - 66, H - 110, 132, 48, 5); c.fillStyle = '#0a0e13'; c.fill(); for (const x of [W / 2 - 58, W / 2 + 2]) { rr(c, x, H - 100, 56, 38, 3); c.fillStyle = lin(c, 0, H - 100, 0, H - 62, '#7d8994', '#3a434c'); c.fill(); hatch(c, x + 28, H - 81, 7) } lamp(c, W / 2 - 40, H - 108, 80, 5, '#ffd27a', 10)
    windows(c, 100, H - 98, 110, 14, 5); windows(c, W - 206, H - 98, 110, 14, 5)
    const cx = W / 2, cy = H / 2 - 74
    c.beginPath(); c.arc(cx, cy, 104, 0, 7); c.fillStyle = lin(c, cx - 104, cy - 104, cx + 104, cy + 104, '#38414b', '#1a1f26'); c.fill()
    c.lineWidth = 12; c.strokeStyle = team; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke()
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.arc(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, 6, 0, 7); c.fillStyle = '#aeb8c2'; c.fill() }
    hazard(c, W / 2 - 80, H - 58, 160, 12)
    vents(c, 84, 200, 26, 130, 6); vents(c, W - 110, 200, 26, 130, 6)
    return art(cv, W, H, 60, [
      { tex: fan(66, 3, '#c6d0da'), x: cx, y: cy, spin: 0.25 }, { tex: GLOW(), x: cx, y: cy, pulse: 1, add: true, tint: team, scale: 1.6 }], { bay: { x: W / 2, y: H - 30, r: 34 } })
  },
  powerplant: team => {
    const [cv, c, W, H] = site('powerplant')
    castShadow(c, 30, 40, W - 60, H - 70, 40)
    box(c, 24, 34, W - 48, H - 56, 34, SAND, 14); panels(c, 34, 10, W - 68, H - 76, 4, 4)
    pipe(c, [110, 214, 110, 252, W - 110, 252, W - 110, 214], 13, '#a8743c'); windows(c, 150, H - 50, 84, 13, 4)
    for (const x of [252, 284, 316]) { drum(c, x, H - 88, 12, 16, '#c7702f'); drum(c, x, H - 104, 8, 8, '#dfe5ea') }
    vents(c, 40, H - 92, 90, 44, 5); lamp(c, 44, 24, 60, 7, team); lamp(c, W - 104, 24, 60, 7, team); hazard(c, W - 130, H - 46, 90, 10)
    const parts: Part[] = []
    for (const x of [110, W - 110]) {
      drum(c, x, 150, 78, 22, HULL); c.beginPath(); c.arc(x, 128, 62, 0, 7); c.fillStyle = rad(c, x, 128, 62, '#2a3540', '#0c1015'); c.fill(); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2; for (const q of [22, 42]) { c.beginPath(); c.arc(x, 128, q, 0, 7); c.stroke() }
      parts.push({ tex: fan(58, 6, '#b9c4ce'), x, y: 128, spin: 5 })
    }
    parts.push({ tex: GLOW(), x: W / 2, y: H - 120, pulse: 2.4, add: true, tint: '#8fe4ff', scale: 1 })
    rr(c, W / 2 - 14, 60, 28, 170, 8); c.fillStyle = lin(c, W / 2 - 14, 0, W / 2 + 14, 0, '#d2fbff', '#48c9f2', '#1a6f96'); c.fill()
    for (const y of [76, 112, 148, 184]) { rr(c, W / 2 - 19, y, 38, 9, 3); c.fillStyle = '#39434d'; c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(W / 2 - 17, y + 1.5, 34, 2) }
    return art(cv, W, H, 34, parts, { chimney: { x: 110, y: 128 } })
  },
  nukepowerplant: team => {
    const [cv, c, W, H] = site('nukepowerplant')
    castShadow(c, 40, 40, W - 80, H - 80, 60)
    pipe(c, [250, 80, 330, 80, 330, 120, W - 280, 120], 20, '#8a949e'); pipe(c, [120, 330, 120, 410, 240, 410], 16, '#a8743c')
    box(c, W - 290, 70, 250, H - 120, 40, HULL, 16); panels(c, W - 280, 42, 230, H - 144, 4, 5); aircon(c, W - 256, 300, 46); aircon(c, W - 196, 300, 46); mast(c, W - 76, 330, 56, '#ff5a4a'); windows(c, W - 270, H - 82, 210, 15, 8)
    crate(c, 44, H - 96, 44, 40, '#7f8a5c'); barrel(c, 210, H - 40, '#e0b43a'); barrel(c, 236, H - 48, '#e0b43a'); vents(c, W - 262, 70, 90, 90, 6); vents(c, W - 150, 70, 90, 90, 6)
    lamp(c, W - 262, 196, 200, 12, team); hazard(c, W - 262, H - 60, 200, 10)
    for (const [x, y, r] of [[150, 170, 112], [300, 320, 100]]) {
      c.save(); c.filter = 'blur(8px)'; c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(x + 34, y + 24, r, 0, 7); c.fill(); c.restore()
      drum(c, x, y, r, 64, PALE)
      for (const q of [18, 40]) { c.beginPath(); c.arc(x, y - q, r, 0.12, Math.PI - 0.12); c.lineWidth = 5; c.strokeStyle = 'rgba(20,28,36,.3)'; c.stroke() }
      c.beginPath(); c.arc(x, y - 64, r * 0.86, 0, 7); c.lineWidth = 3; c.strokeStyle = 'rgba(12,18,24,.4)'; c.stroke(); c.beginPath(); c.arc(x, y - 64, r * 0.74, 0, 7); c.fillStyle = rad(c, x, y - 64, r * 0.74, '#b9ffce', '#2f8f5c', '#0c1d16'); c.fill()
      c.lineWidth = 7; c.strokeStyle = team; c.stroke()
    }
    c.beginPath(); c.moveTo(380, 250); c.lineTo(440, 250); c.lineWidth = 26; c.strokeStyle = DARK; c.stroke()
    return art(cv, W, H, 64, [
      { tex: GLOW(), x: 150, y: 106, pulse: 1.3, add: true, tint: '#58ff9c', scale: 1.7 }, { tex: GLOW(), x: 300, y: 256, pulse: 1.7, add: true, tint: '#58ff9c', scale: 1.5 }], { chimney: { x: 150, y: 106 } })
  },
  magmapump: team => {
    const [cv, c, W, H] = site('magmapump')
    c.beginPath(); c.arc(W / 2, H / 2, 82, 0, 7); c.fillStyle = rad(c, W / 2, H / 2, 82, '#ffd27a', '#ff6a1f', '#4a1206'); c.fill()
    for (let i = 0; i < 4; i++) { c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4 + (i * Math.PI) / 2); box(c, 46, -14, 50, 28, 10, DARK, 6); c.fillStyle = 'rgba(210,220,228,.75)'; c.fillRect(52, -14, 34, 5); hatch(c, 84, -10, 5); c.restore() }
    bolts(c, W / 2, H / 2, 90, 16)
    drum(c, W / 2, H / 2 + 6, 50, 34, HULL); pipe(c, [W / 2 + 34, H / 2 + 14, W - 26, H - 40, W - 26, H - 14], 11, '#b0602c'); lamp(c, W / 2 - 16, H / 2 + 32, 32, 6, team, 8); c.beginPath(); c.arc(W / 2, H / 2 - 28, 32, 0, 7); c.fillStyle = '#1b0d08'; c.fill(); c.lineWidth = 6; c.strokeStyle = team; c.stroke()
    return art(cv, W, H, 34, [{ tex: fan(28, 4, '#d9a066'), x: W / 2, y: H / 2 - 28, spin: 3 }, { tex: GLOW(), x: W / 2, y: H / 2 - 10, pulse: 2, add: true, tint: '#ff7a22', scale: 1.7 }])
  },
  camp: team => {
    const [cv, c, W, H] = site('camp')
    castShadow(c, 40, 60, 380, 220, 44)
    rr(c, 440, 60, W - 480, H - 110, 14); c.fillStyle = '#6d6350'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([16, 12]); c.lineWidth = 4; c.stroke(); c.setLineDash([])
    for (let i = 0; i < 3; i++) { // cibles d'entraînement
      const x = 482 + i * 56, y = 96
      rr(c, x - 3, y, 6, 22, 1); c.fillStyle = '#4a3a24'; c.fill()
      for (const [r, col] of [[17, '#f2ede2'], [11, '#d8434a'], [5, '#f2ede2']] as const) { c.beginPath(); c.arc(x, y - 6, r, 0, 7); c.fillStyle = col; c.fill() }
    }
    for (let i = 0; i < 5; i++) { rr(c, 452 + i * 34, H - 92 + (i % 2) * 5, 36, 18, 8); c.fillStyle = lin(c, 0, H - 92, 0, H - 72, '#b9a374', '#76643f'); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke() }
    crate(c, 456, 330, 38, 32, '#7d8a55'); crate(c, 590, 340, 34, 30, '#97805a')
    for (let i = 0; i < 2; i++) { // baraquements à toit bombé
      const y = 60 + i * 176; box(c, 34, y, 380, 140, 34, i ? HULL : SAND, 26)
      for (let x = 60; x < 400; x += 40) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, y - 30, 5, 134) }
      rr(c, 56, y + 20, 336, 18, 6); c.fillStyle = team; c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(60, y + 22, 328, 4)
      windows(c, 60, y + 112, 230, 15, 8); rr(c, 330, y + 109, 44, 30, 3); c.fillStyle = '#0c1116'; c.fill(); lamp(c, 336, y + 106, 32, 4, '#ffe2a0', 8)
      aircon(c, 70, y + 62, 34); aircon(c, 330, y + 62, 34); hatch(c, 220, y + 70, 13)
    }
    mast(c, 424, H - 60, 90, team); barrel(c, 60, H - 34, '#5f7a4a'); barrel(c, 86, H - 30, '#5f7a4a'); hazard(c, 440, H - 48, W - 480, 12)
    return art(cv, W, H, 36, [{ tex: GLOW(), x: 220, y: 346, pulse: 0.8, add: true, tint: '#ffcf80', scale: 1 }], { bay: { x: 540, y: 232, r: 62 } })
  },
  vfac: team => {
    const [cv, c, W, H] = site('vfac')
    castShadow(c, 36, 40, W - 90, H - 120, 60)
    box(c, 30, 60, 430, H - 120, 54, HULL, 14)
    for (let x = 52; x < 440; x += 34) { c.fillStyle = lin(c, x, 0, x + 26, 0, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.26)'); c.fillRect(x, 20, 26, H - 146) }
    for (const y of [44, 226]) skylight(c, 66, y, 358, 46, 8)
    aircon(c, 64, 330, 40); aircon(c, 386, 330, 40); hatch(c, 245, 322, 15); mast(c, 446, 70, 60, '#ff5a4a')
    rr(c, 50, 150, 390, 44, 6); c.fillStyle = team; c.fill(); rr(c, 50, 150, 390, 14, 6); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill()
    box(c, 482, 80, 156, 190, 40, DARK, 12); panels(c, 490, 48, 140, 174, 2, 3); vents(c, 504, 60, 110, 56, 5); windows(c, 500, 242, 120, 14, 5); pipe(c, [470, 120, 470, 220, 520, 220], 12, '#a8743c')
    drum(c, 560, 200, 40, 30, PALE)
    rr(c, 130, H - 112, 230, 62, 6); c.fillStyle = '#0c1116'; c.fill(); c.fillStyle = 'rgba(255,178,74,.16)'; c.fillRect(138, H - 92, 214, 40); for (let y = H - 92; y < H - 74; y += 6) { c.fillStyle = '#5b6570'; c.fillRect(134, y, 222, 4) }
    hazard(c, 120, H - 52, 250, 16); lamp(c, 150, H - 104, 190, 8, '#ffd27a'); windows(c, 48, H - 100, 70, 15, 3); windows(c, 376, H - 100, 70, 15, 3)
    crate(c, 40, H - 40, 40, 30, '#7d8a55'); barrel(c, 400, H - 26, '#c0522f'); barrel(c, 426, H - 32, '#c0522f')
    rr(c, 490, 300, 140, 140, 10); c.fillStyle = '#343b44'; c.fill(); hazard(c, 490, 292, 140, 10); hazard(c, 490, 438, 140, 10); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.setLineDash([12, 8]); c.strokeRect(504, 312, 112, 116); c.setLineDash([])
    return art(cv, W, H, 54, [{ tex: fan(30, 5, '#c6d0da'), x: 560, y: 170, spin: 4 }, { tex: GLOW(), x: 245, y: H - 84, pulse: 1.6, add: true, tint: '#ffb14a', scale: 1.6 }], { bay: { x: 560, y: 370, r: 70, arms: true }, chimney: { x: 560, y: 170 } })
  },
  aircraftfactory: team => {
    const [cv, c, W, H] = site('aircraftfactory')
    castShadow(c, 36, 30, 300, H - 110, 60)
    box(c, 30, 56, 290, H - 110, 54, HULL, 40); for (let y = 30; y < H - 130; y += 44) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(38, y, 274, 7); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(38, y + 7, 274, 2) }
    for (const y of [60, 200, 340]) { skylight(c, 56, y, 74, 74, 3); skylight(c, 222, y, 74, 74, 3) }
    rr(c, 90, H - 104, 170, 48, 5); c.fillStyle = '#0c1116'; c.fill(); for (let x = 96; x < 254; x += 20) { c.fillStyle = '#59636e'; c.fillRect(x, H - 98, 17, 42) } lamp(c, 110, H - 102, 130, 5, '#ffd27a')
    rr(c, 150, 16, 50, H - 130, 8); c.fillStyle = team; c.fill()
    const x = 500, y = 250; c.beginPath(); c.arc(x, y, 146, 0, 7); c.fillStyle = '#343b44'; c.fill(); c.lineWidth = 9; c.strokeStyle = '#e8edf2'; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,210,122,.7)'; c.setLineDash([14, 10]); c.beginPath(); c.arc(x, y, 118, 0, 7); c.stroke(); c.setLineDash([]); bolts(c, x, y, 134, 24)
    c.lineWidth = 16; c.strokeStyle = team; c.beginPath(); c.moveTo(x - 48, y - 62); c.lineTo(x - 48, y + 62); c.moveTo(x + 48, y - 62); c.lineTo(x + 48, y + 62); c.moveTo(x - 48, y); c.lineTo(x + 48, y); c.stroke()
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; lamp(c, x + Math.cos(a) * 146 - 5, y + Math.sin(a) * 146 - 5, 10, 10, '#ffd27a') }
    box(c, 380, H - 140, 110, 90, 60, PALE, 10); rr(c, 392, H - 190, 86, 34, 5); c.fillStyle = lin(c, 0, H - 190, 0, H - 156, '#d8f5ff', '#58b9e2'); c.fill(); c.fillStyle = 'rgba(10,16,22,.7)'; for (const i of [412, 434, 456]) c.fillRect(i, H - 190, 3, 34); mast(c, 470, H - 194, 40, '#ff5a4a')
    drum(c, 560, H - 60, 32, 40, PALE); drum(c, 620, H - 50, 26, 34, PALE); pipe(c, [560, H - 60, 560, H - 24, 620, H - 24], 9, '#b0602c'); crate(c, 330, H - 50, 36, 30, '#7d8a55')
    return art(cv, W, H, 56, [{ tex: GLOW(), x, y, pulse: 1.2, add: true, tint: team, scale: 2 }], { bay: { x, y, r: 128, arms: true } })
  },
  hosp: team => {
    const [cv, c, W, H] = site('hosp')
    castShadow(c, 40, 50, W - 80, H - 100, 46)
    box(c, 34, 60, W - 68, H - 110, 42, '#c9d1d6', 26); panels(c, 46, 30, W - 92, H - 134, 6, 4); box(c, 110, 90, W - 220, H - 220, 26, '#e6ecef', 22); panels(c, 122, 76, W - 244, H - 246, 3, 3)
    aircon(c, 122, H - 176, 36); aircon(c, W - 158, H - 176, 36); mast(c, W - 128, 100, 40, '#ff5a4a'); windows(c, 60, H - 82, 150, 15, 6, '#c9f3ff'); windows(c, W - 208, H - 82, 150, 15, 6, '#c9f3ff')
    rr(c, W / 2 - 40, H - 90, 80, 40, 4); c.fillStyle = '#0c141a'; c.fill(); rr(c, W / 2 - 34, H - 84, 32, 34, 2); c.fillStyle = '#a9e4f5'; c.fill(); rr(c, W / 2 + 2, H - 84, 32, 34, 2); c.fill()
    const x = W / 2, y = H / 2 - 44; c.fillStyle = '#e8414e'; rr(c, x - 24, y - 72, 48, 144, 8); c.fill(); rr(c, x - 72, y - 24, 144, 48, 8); c.fill()
    lamp(c, W / 2 - 36, H - 96, 72, 6, '#ff6a70'); lamp(c, 70, 28, W - 140, 7, team); vents(c, 56, 60, 34, 120, 6); vents(c, W - 90, 60, 34, 120, 6)
    return art(cv, W, H, 46, [{ tex: GLOW(), x, y, pulse: 1.2, add: true, tint: '#ff5a66', scale: 1.4 }], { bay: { x: W / 2, y: H - 26, r: 32 } })
  },
  // Mitrailleuse : affût léger et ouvert, dans un nid de sacs de sable.
  gturret: team => {
    const [cv, c, W, H] = site('gturret'), x = W / 2, y = H / 2
    castShadow(c, 40, 46, W - 80, H - 88, 16)
    c.beginPath(); c.arc(x, y, 72, 0, 7); c.fillStyle = rad(c, x, y, 72, '#7d6d51', '#4f4431'); c.fill()
    for (const [r, n, z] of [[76, 15, 0], [73, 14, 9]]) for (let i = 0; i < n; i++) sandbag(c, x, y - z, r, ((i + z / 18) * Math.PI * 2) / n)
    drum(c, x, y + 4, 34, 20, DARK); c.beginPath(); c.arc(x, y - 16, 25, 0, 7); c.lineWidth = 4; c.strokeStyle = team; c.stroke()
    crate(c, 10, H - 40, 28, 26, '#7d8a55'); lamp(c, W - 40, H - 18, 26, 6, team, 8)
    return art(cv, W, H, 16, [], { barrels: [-10, 10].map(y => ({ y, muzzle: 96, frames: [unit(220, c => barrelTube(c, 8, y, 88, 7))] })), turret: unit(220, c => {
      for (const o of [-1, 1]) { rr(c, -20, o * 27 - 9, 28, 18, 3); c.fillStyle = lin(c, 0, o * 27 - 9, 0, o * 27 + 9, '#8d9a63', '#4a5433'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#e0b04a'; for (let i = 0; i < 4; i++) c.fillRect(-6 + i * 4, o * 16 - 3, 2.5, 6) } // bandes de munitions
      rr(c, -28, -14, 48, 28, 6); c.fillStyle = lin(c, 0, -14, 0, 14, '#8b96a1', '#39424b'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.7)'; c.lineWidth = 2; c.stroke()
      plate(c, [18, -44, 27, -44, 38, -15, 38, 15, 27, 44, 18, 44, 27, 14, 27, -14], team) // bouclier
      c.beginPath(); c.arc(-6, 0, 8, 0, 7); c.fillStyle = '#9fe8ff'; c.fill(); c.strokeStyle = '#1b2229'; c.lineWidth = 3; c.stroke()
    }) })
  },
  // Tourelle lourde : bunker carré, deux canons rotatifs à six tubes.
  biggunturret: team => {
    const [cv, c, W, H] = site('biggunturret')
    castShadow(c, 20, 30, W - 40, H - 48, 34); box(c, 14, 40, W - 28, H - 54, 30, SAND, 20); panels(c, 22, 18, W - 44, H - 66, 3, 3)
    windows(c, 48, H - 34, W - 96, 9, 5); hazard(c, 40, H - 60, W - 80, 7)
    for (const x of [30, W - 30]) for (const y of [26, H - 60]) hatch(c, x, y, 7, SAND)
    c.beginPath(); c.arc(W / 2, H / 2 - 24, 62, 0, 7); c.fillStyle = rad(c, W / 2, H / 2 - 24, 62, '#39424b', '#1c2228'); c.fill(); c.lineWidth = 6; c.strokeStyle = team; c.stroke()
    return art(cv, W, H, 24, [], { barrels: [-40, 40].map(y => ({ y, muzzle: 98, frames: [0, 1, 2].map(f => unit(250, c => {
      // Six tubes autour d'un axe : on dessine ceux du dessous d'abord.
      const tubes = [0, 1, 2, 3, 4, 5].map(i => ((i + f / 3) * Math.PI) / 3).sort((a, b) => Math.cos(a) - Math.cos(b))
      for (const a of tubes) barrelTube(c, 10, y + Math.sin(a) * 10, 88, 5 + Math.cos(a))
      for (const x of [46, 86]) { rr(c, x, y - 14, 8, 28, 3); c.fillStyle = lin(c, 0, y - 14, 0, y + 14, '#77828e', '#1f252b'); c.fill(); c.fillStyle = 'rgba(220,230,238,.6)'; for (const a of tubes) if (Math.cos(a) > 0) c.fillRect(x + 1, y + Math.sin(a) * 12 - 1, 6, 2) }
    })) })), turret: unit(250, c => {
      for (const s of [-1, 1]) {
        const y = s * 40
        rr(c, -26, y - 17, 56, 34, 9); c.fillStyle = lin(c, 0, y - 17, 0, y + 17, '#a2adb8', '#5c6772', '#2a3138'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.7)'; c.lineWidth = 2; c.stroke(); vents(c, -18, y - 10, 20, 20, 3)
        drumTop(c, -36, s * 32, 15)
      }
      plate(c, [-52, -20, -34, -34, 20, -26, 36, -12, 36, 12, 20, 26, -34, 34, -52, 20], mix(HULL, team, 0.35))
      rr(c, -44, -9, 34, 18, 3); c.fillStyle = team; c.fill(); hatch(c, 6, 0, 13); rr(c, 24, -8, 7, 16, 2); c.fillStyle = '#9fe8ff'; c.fill()
    }) })
  },
  // Canon : pièce d'artillerie sur plateforme ronde, un très long tube et sa culasse.
  cannon: team => {
    const [cv, c, W, H] = site('cannon'), x = W / 2, y = H / 2
    castShadow(c, 24, 34, W - 48, H - 60, 22); drum(c, x, y + 8, 88, 16, HULL)
    c.beginPath(); c.arc(x, y - 8, 74, 0, 7); c.lineWidth = 9; c.strokeStyle = '#1b1d21'; c.stroke(); c.setLineDash([12, 11]); c.strokeStyle = '#e9b13a'; c.stroke(); c.setLineDash([])
    c.beginPath(); c.arc(x, y - 8, 58, 0, 7); c.fillStyle = rad(c, x, y - 8, 58, '#454f59', '#272e35'); c.fill(); c.lineWidth = 5; c.strokeStyle = team; c.stroke()
    for (let i = 0; i < 3; i++) barrel(c, 18 + i * 17, H - 12, '#c79a45') // obus en attente
    lamp(c, W - 48, H - 16, 32, 6, team, 8)
    return art(cv, W, H, 18, [], { barrels: [{ y: 0, muzzle: 180, frames: [unit(390, c => {
      barrelTube(c, 20, 0, 152, 20)
      rr(c, 154, -17, 26, 34, 4); c.fillStyle = lin(c, 0, -17, 0, 17, '#6a7580', '#1f252b'); c.fill(); c.fillStyle = '#0b0e12'; for (const k of [160, 169]) c.fillRect(k, -13, 4, 26)
      rr(c, -84, -15, 34, 30, 4); c.fillStyle = lin(c, 0, -15, 0, 15, '#59636e', '#20262c'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.7)'; c.lineWidth = 2; c.stroke() // culasse
    })] }], turret: unit(390, c => {
      barrelTube(c, 14, 0, 74, 30) // manchon fixe, le tube y coulisse
      for (const o of [-20, 20]) barrelTube(c, 4, o, 58, 9) // freins de recul
      plate(c, [-66, -22, -40, -40, 6, -40, 34, -26, 34, 26, 6, 40, -40, 40, -66, 22], mix(HULL, team, 0.22))
      for (const o of [-1, 1]) { rr(c, -34, o * 29 - 5, 40, 10, 3); c.fillStyle = team; c.fill() }
      vents(c, -42, -14, 26, 28, 4); hatch(c, 8, 0, 12)
    }) })
  },
  // Radar : parabole treillis sur pylône, source au foyer.
  radar: team => {
    const [cv, c, W, H] = site('radar'); box(c, 16, 38, W - 32, H - 48, 14, HULL, 6); vents(c, 24, H - 38, 20, 14, 3); lamp(c, W - 40, H - 20, 20, 5, team, 8); drum(c, W / 2, H / 2 + 8, 17, 20, DARK)
    for (const [x, y] of [[13, 13], [W - 13, 13]]) hatch(c, x, y, 4)
    return art(cv, W, H, 26, [{ tex: unit(110, c => {
      const dish = () => { c.beginPath(); c.moveTo(20, -46); c.quadraticCurveTo(-26, 0, 20, 46); c.quadraticCurveTo(2, 0, 20, -46); c.closePath() }
      rr(c, -28, -9, 20, 18, 3); c.fillStyle = '#39424b'; c.fill()
      c.strokeStyle = '#cfd7de'; c.lineWidth = 2; c.beginPath(); for (const y of [-26, 0, 26]) { c.moveTo(2, y); c.lineTo(38, 0) } c.stroke()
      dish(); c.fillStyle = lin(c, 0, -46, 0, 46, '#f4f8fb', '#a3aeb9', '#525c66'); c.fill(); c.strokeStyle = team; c.lineWidth = 3; c.stroke()
      c.save(); dish(); c.clip(); c.strokeStyle = 'rgba(20,28,36,.45)'; c.lineWidth = 1.5; c.beginPath(); for (let y = -40; y < 44; y += 9) { c.moveTo(-20, y); c.lineTo(24, y) } c.stroke(); c.restore()
      c.beginPath(); c.arc(38, 0, 6, 0, 7); c.fillStyle = team; c.fill(); c.strokeStyle = '#1b2229'; c.lineWidth = 1.5; c.stroke()
    }), x: W / 2, y: H / 2 - 14, spin: 1.2 }])
  },
  // Caméra : tête à objectif et projecteurs sur un trépied.
  cam: team => {
    const [cv, c, W, H] = site('cam'), x = W / 2, y = H / 2
    for (const [u, v] of [[16, H - 16], [W - 16, H - 16], [x, 12]]) { pipe(c, [u, v, x, y + 4], 6, '#59636e'); hatch(c, u, v, 7) }
    drum(c, x, y + 14, 13, 38, DARK); lamp(c, x - 9, H - 15, 18, 5, team, 8)
    return art(cv, W, H, 40, [{ tex: unit(90, c => {
      for (const s of [-1, 1]) { rr(c, -8, s * 19 - 6, 20, 12, 3); c.fillStyle = '#39424b'; c.fill(); rr(c, 9, s * 19 - 5, 5, 10, 2); c.fillStyle = '#fff3c4'; c.fill() }
      rr(c, -26, -13, 42, 26, 5); c.fillStyle = lin(c, 0, -13, 0, 13, '#eef3f7', '#7f8a95'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2; c.stroke(); rr(c, -20, -5, 16, 10, 2); c.fillStyle = team; c.fill()
      rr(c, 14, -10, 16, 20, 3); c.fillStyle = '#20262c'; c.fill(); rr(c, 27, -8, 5, 16, 2); c.fillStyle = '#9fe8ff'; c.fill()
    }), x, y: y - 26, spin: 0.5 }, { tex: GLOW(), x, y: y - 26, pulse: 2, add: true, tint: team, scale: 0.5 }])
  },
}

/** Tube de canon couché vers la droite, partant de `x`. */
function barrelTube(c: C, x: number, y: number, len: number, bore: number) {
  rr(c, x, y - bore / 2, len, bore, 2); c.fillStyle = lin(c, 0, y - bore / 2, 0, y + bore / 2, '#d3dbe2', '#66717c', '#20252b'); c.fill()
  c.fillStyle = 'rgba(0,0,0,.4)'; for (const k of [0.45, 0.7]) c.fillRect(x + len * k, y - bore / 2, 2, bore)
  c.fillStyle = '#0b0e12'; c.fillRect(x + len - 3, y - bore / 2, 3, bore)
}

/** Chargeur circulaire vu de dessus. */
function drumTop(c: C, x: number, y: number, r: number) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = rad(c, x - r * 0.3, y - r * 0.3, r * 1.3, '#a9b56f', '#414a2c'); c.fill(); c.strokeStyle = 'rgba(8,12,18,.7)'; c.lineWidth = 2; c.stroke(); bolts(c, x, y, r * 0.6, 6)
}

function sandbag(c: C, x: number, y: number, r: number, a: number) {
  c.save(); c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); c.rotate(a + Math.PI / 2)
  rr(c, -17, -9, 34, 18, 8); c.fillStyle = lin(c, -12, -9, 12, 9, '#c4ae7e', '#84714a'); c.fill(); c.strokeStyle = 'rgba(30,22,10,.55)'; c.lineWidth = 2; c.stroke()
  c.restore()
}

export const buildingArt: (type: string, owner: number) => Art = memo((type, owner) => BUILDINGS[type](TEAM[owner]))
