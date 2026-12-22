// Bâtiments, vus de dessus légèrement inclinés. Une fonction de dessin par type.
import { type C, canvas, lin, memo, PX, rad, rr, TEAM } from './canvas.ts'
import { GLOW } from './effects.ts'
import { box, castShadow, DARK, drum, fan, gun, hazard, HULL, lamp, PALE, SAND, vents } from './shapes.ts'
import { DEFS } from '../data/units.ts'

export interface Part { tex: HTMLCanvasElement; x: number; y: number; spin?: number; pulse?: number; aim?: boolean; add?: boolean; tint?: string; scale?: number }

export interface Art { tex: HTMLCanvasElement; w: number; h: number; parts: Part[]; turret?: HTMLCanvasElement; height: number }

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

const art = (tex: HTMLCanvasElement, W: number, H: number, height: number, parts: Part[] = [], turret?: HTMLCanvasElement): Art => ({ tex, w: W / PX, h: H / PX, height, parts, turret })

const BUILDINGS: Record<string, Draw> = {
  vault: team => {
    const [cv, c, W, H] = site('vault')
    castShadow(c, 40, 40, W - 80, H - 80, 60)
    for (const [x, y] of [[26, 26], [W - 126, 26], [26, H - 126], [W - 126, H - 126]]) { box(c, x, y, 100, 100, 26, DARK, 14); lamp(c, x + 36, y + 14, 28, 8, team) }
    box(c, 62, 62, W - 124, H - 124, 50, HULL, 34)
    box(c, 116, 104, W - 232, H - 236, 26, PALE, 28)
    const cx = W / 2, cy = H / 2 - 74
    c.beginPath(); c.arc(cx, cy, 104, 0, 7); c.fillStyle = lin(c, cx - 104, cy - 104, cx + 104, cy + 104, '#38414b', '#1a1f26'); c.fill()
    c.lineWidth = 12; c.strokeStyle = team; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke()
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.arc(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, 6, 0, 7); c.fillStyle = '#aeb8c2'; c.fill() }
    hazard(c, W / 2 - 90, H - 80, 180, 14)
    vents(c, 84, 200, 26, 130, 6); vents(c, W - 110, 200, 26, 130, 6)
    return art(cv, W, H, 60, [
      { tex: fan(66, 3, '#c6d0da'), x: cx, y: cy, spin: 0.25 }, { tex: GLOW(), x: cx, y: cy, pulse: 1, add: true, tint: team, scale: 1.6 }])
  },
  powerplant: team => {
    const [cv, c, W, H] = site('powerplant')
    castShadow(c, 30, 40, W - 60, H - 70, 40)
    box(c, 24, 34, W - 48, H - 56, 34, SAND, 14)
    vents(c, 40, H - 92, 90, 44, 5); lamp(c, W - 150, H - 78, 100, 10, team); hazard(c, W - 150, H - 58, 100, 10)
    const parts: Part[] = []
    for (const x of [110, W - 110]) {
      drum(c, x, 150, 78, 22, HULL); c.beginPath(); c.arc(x, 128, 62, 0, 7); c.fillStyle = '#10151b'; c.fill()
      parts.push({ tex: fan(58, 6, '#b9c4ce'), x, y: 128, spin: 5 })
    }
    parts.push({ tex: GLOW(), x: W / 2, y: H - 120, pulse: 2.4, add: true, tint: '#8fe4ff', scale: 1 })
    rr(c, W / 2 - 14, 60, 28, 170, 8); c.fillStyle = lin(c, W / 2 - 14, 0, W / 2 + 14, 0, '#d2fbff', '#48c9f2', '#1a6f96'); c.fill()
    return art(cv, W, H, 34, parts)
  },
  nukepowerplant: team => {
    const [cv, c, W, H] = site('nukepowerplant')
    castShadow(c, 40, 40, W - 80, H - 80, 60)
    box(c, W - 290, 70, 250, H - 120, 40, HULL, 16); vents(c, W - 262, 70, 90, 90, 6); vents(c, W - 150, 70, 90, 90, 6)
    lamp(c, W - 262, 196, 200, 12, team); hazard(c, W - 262, H - 116, 200, 14)
    for (const [x, y, r] of [[150, 170, 112], [300, 320, 100]]) {
      c.save(); c.filter = 'blur(8px)'; c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(x + 34, y + 24, r, 0, 7); c.fill(); c.restore()
      drum(c, x, y, r, 64, PALE); c.beginPath(); c.arc(x, y - 64, r * 0.74, 0, 7); c.fillStyle = rad(c, x, y - 64, r * 0.74, '#b9ffce', '#2f8f5c', '#0c1d16'); c.fill()
      c.lineWidth = 7; c.strokeStyle = team; c.stroke()
    }
    c.beginPath(); c.moveTo(380, 250); c.lineTo(440, 250); c.lineWidth = 26; c.strokeStyle = DARK; c.stroke()
    return art(cv, W, H, 64, [
      { tex: GLOW(), x: 150, y: 106, pulse: 1.3, add: true, tint: '#58ff9c', scale: 1.7 }, { tex: GLOW(), x: 300, y: 256, pulse: 1.7, add: true, tint: '#58ff9c', scale: 1.5 }])
  },
  magmapump: team => {
    const [cv, c, W, H] = site('magmapump')
    c.beginPath(); c.arc(W / 2, H / 2, 82, 0, 7); c.fillStyle = rad(c, W / 2, H / 2, 82, '#ffd27a', '#ff6a1f', '#4a1206'); c.fill()
    for (let i = 0; i < 4; i++) { c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4 + (i * Math.PI) / 2); box(c, 46, -14, 50, 28, 10, DARK, 6); c.restore() }
    drum(c, W / 2, H / 2 + 6, 50, 34, HULL); c.beginPath(); c.arc(W / 2, H / 2 - 28, 32, 0, 7); c.fillStyle = '#1b0d08'; c.fill(); c.lineWidth = 6; c.strokeStyle = team; c.stroke()
    return art(cv, W, H, 34, [{ tex: fan(28, 4, '#d9a066'), x: W / 2, y: H / 2 - 28, spin: 3 }, { tex: GLOW(), x: W / 2, y: H / 2 - 10, pulse: 2, add: true, tint: '#ff7a22', scale: 1.7 }])
  },
  camp: team => {
    const [cv, c, W, H] = site('camp')
    castShadow(c, 40, 60, 380, 220, 44)
    rr(c, 440, 60, W - 480, H - 110, 14); c.fillStyle = '#6d6350'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([16, 12]); c.lineWidth = 4; c.stroke(); c.setLineDash([])
    for (let i = 0; i < 3; i++) box(c, 456 + i * 38, 110 + i * 84, 80, 26, 12, '#97805a', 4)
    for (let i = 0; i < 2; i++) { // baraquements à toit bombé
      const y = 60 + i * 176; box(c, 34, y, 380, 140, 34, i ? HULL : SAND, 26)
      for (let x = 60; x < 400; x += 40) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, y - 30, 5, 134) }
      rr(c, 56, y - 6 + 26, 336, 20, 6); c.fillStyle = team; c.fill()
    }
    lamp(c, 180, 340, 80, 10, '#ffe2a0'); hazard(c, 440, H - 48, W - 480, 12)
    return art(cv, W, H, 36, [{ tex: GLOW(), x: 220, y: 346, pulse: 0.8, add: true, tint: '#ffcf80', scale: 1 }])
  },
  vfac: team => {
    const [cv, c, W, H] = site('vfac')
    castShadow(c, 36, 40, W - 90, H - 120, 60)
    box(c, 30, 60, 430, H - 120, 54, HULL, 14)
    for (let x = 52; x < 440; x += 34) { c.fillStyle = lin(c, x, 0, x + 26, 0, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.26)'); c.fillRect(x, 20, 26, H - 146) }
    rr(c, 50, 150, 390, 44, 6); c.fillStyle = team; c.fill(); rr(c, 50, 150, 390, 14, 6); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill()
    box(c, 482, 80, 156, 190, 40, DARK, 12); vents(c, 504, 66, 110, 66, 5)
    drum(c, 560, 200, 40, 30, PALE)
    rr(c, 130, H - 112, 230, 62, 6); c.fillStyle = '#0c1116'; c.fill(); hazard(c, 120, H - 52, 250, 16); lamp(c, 150, H - 104, 190, 8, '#ffd27a')
    rr(c, 490, 300, 140, 140, 10); c.fillStyle = '#3b424b'; c.fill(); hazard(c, 490, 300, 140, 12)
    return art(cv, W, H, 54, [{ tex: fan(30, 5, '#c6d0da'), x: 560, y: 170, spin: 4 }, { tex: GLOW(), x: 245, y: H - 84, pulse: 1.6, add: true, tint: '#ffb14a', scale: 1.6 }])
  },
  aircraftfactory: team => {
    const [cv, c, W, H] = site('aircraftfactory')
    castShadow(c, 36, 30, 300, H - 110, 60)
    box(c, 30, 56, 290, H - 110, 54, HULL, 40); for (let y = 30; y < H - 130; y += 44) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(38, y, 274, 7) }
    rr(c, 150, 16, 50, H - 130, 8); c.fillStyle = team; c.fill()
    const x = 500, y = 250; c.beginPath(); c.arc(x, y, 146, 0, 7); c.fillStyle = '#343b44'; c.fill(); c.lineWidth = 9; c.strokeStyle = '#e8edf2'; c.stroke()
    c.lineWidth = 16; c.strokeStyle = team; c.beginPath(); c.moveTo(x - 48, y - 62); c.lineTo(x - 48, y + 62); c.moveTo(x + 48, y - 62); c.lineTo(x + 48, y + 62); c.moveTo(x - 48, y); c.lineTo(x + 48, y); c.stroke()
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; lamp(c, x + Math.cos(a) * 146 - 5, y + Math.sin(a) * 146 - 5, 10, 10, '#ffd27a') }
    box(c, 380, H - 140, 110, 90, 60, PALE, 10); rr(c, 392, H - 190, 86, 34, 5); c.fillStyle = '#7fd8ff'; c.fill()
    return art(cv, W, H, 56, [{ tex: GLOW(), x, y, pulse: 1.2, add: true, tint: team, scale: 2 }])
  },
  hosp: team => {
    const [cv, c, W, H] = site('hosp')
    castShadow(c, 40, 50, W - 80, H - 100, 46)
    box(c, 34, 60, W - 68, H - 110, 42, '#c9d1d6', 26); box(c, 110, 90, W - 220, H - 220, 26, '#e6ecef', 22)
    const x = W / 2, y = H / 2 - 44; c.fillStyle = '#e8414e'; rr(c, x - 24, y - 72, 48, 144, 8); c.fill(); rr(c, x - 72, y - 24, 144, 48, 8); c.fill()
    lamp(c, 70, H - 84, W - 140, 10, team); vents(c, 56, 60, 34, 120, 6); vents(c, W - 90, 60, 34, 120, 6)
    return art(cv, W, H, 46, [{ tex: GLOW(), x, y, pulse: 1.2, add: true, tint: '#ff5a66', scale: 1.4 }])
  },
  gturret: team => turret('gturret', 78, 11, team, true, 34),
  biggunturret: team => turret('biggunturret', 92, 20, team, true, 50),
  cannon: team => turret('cannon', 165, 28, team, false, 52),
  radar: team => {
    const [cv, c, W, H] = site('radar'); drum(c, W / 2, H / 2 + 14, 26, 26, DARK); lamp(c, W / 2 - 12, H - 22, 24, 6, team)
    const [d, k] = canvas(96, 96); k.translate(48, 48); k.beginPath(); k.ellipse(6, 0, 15, 40, 0, 0, 7); k.fillStyle = lin(k, -10, -40, 20, 40, '#eef3f7', '#8f9aa6', '#444d57'); k.fill(); k.strokeStyle = team; k.lineWidth = 4; k.stroke()
    k.fillStyle = '#dfe6ec'; k.fillRect(8, -3, 28, 6); k.beginPath(); k.arc(36, 0, 6, 0, 7); k.fillStyle = team; k.fill()
    return art(cv, W, H, 26, [{ tex: d, x: W / 2, y: H / 2 - 14, spin: 1.2 }])
  },
  cam: team => {
    const [cv, c, W, H] = site('cam'); drum(c, W / 2, H / 2 + 16, 16, 40, DARK)
    const [d, k] = canvas(80, 80); k.translate(40, 40); rr(k, -16, -11, 38, 22, 6); k.fillStyle = lin(k, 0, -11, 0, 11, '#dfe6ec', '#66717c'); k.fill(); k.beginPath(); k.arc(24, 0, 9, 0, 7); k.fillStyle = team; k.fill()
    return art(cv, W, H, 40, [{ tex: d, x: W / 2, y: H / 2 - 26, spin: 0.5 }, { tex: GLOW(), x: W / 2, y: H / 2 - 26, pulse: 2, add: true, tint: team, scale: 0.5 }])
  },
}

function turret(type: string, len: number, bore: number, team: string, twin: boolean, body: number): Art {
  const [cv, c, W, H] = site(type)
  for (const [x, y] of [[14, 20], [W - 54, 20], [14, H - 56], [W - 54, H - 56]]) box(c, x, y, 40, 40, 10, SAND, 8)
  castShadow(c, 50, 50, 90, 90, 30); drum(c, W / 2, H / 2 + 8, 66, 24, DARK)
  c.beginPath(); c.arc(W / 2, H / 2 - 16, 56, 0, 7); c.lineWidth = 6; c.strokeStyle = team; c.stroke()
  return art(cv, W, H, 24, [], gun(len, bore, team, twin, body))
}

export const buildingArt: (type: string, owner: number) => Art = memo((type, owner) => BUILDINGS[type](TEAM[owner]))
