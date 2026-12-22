// Unités, dessinées tournées vers la droite puis pivotées par le moteur de rendu.
import { lin, memo, mix, rad, rr, shade, TEAM } from './canvas.ts'
import { box, DARK, gun, HULL, plate, rotor, tracks, vents, unit, wheels } from './shapes.ts'
import { DEFS } from '../data/units.ts'

function soldier(team: string, step: number, kit: string): HTMLCanvasElement {
  return unit(120, c => {
    for (const s of [-1, 1]) { rr(c, -9 + step * s * 12, s * 11 - 7, 24, 14, 7); c.fillStyle = '#20252b'; c.fill() }
    if (kit === 'engineer') { box(c, -32, -15, 20, 30, 0, '#d99b2b', 5) } else if (kit === 'medic') { box(c, -32, -15, 20, 30, 0, '#eef2f4', 5); c.fillStyle = '#e8414e'; c.fillRect(-24, -9, 5, 18); c.fillRect(-30, -2.5, 17, 5) } else box(c, -30, -13, 16, 26, 0, '#39424c', 5)
    c.beginPath(); c.ellipse(0, 0, 17, 27, 0, 0, 7); c.fillStyle = lin(c, -12, -27, 10, 27, shade(team, 0.25), shade(team, -0.25), shade(team, -0.6)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.stroke()
    // bras et équipement
    c.lineCap = 'round'; c.lineWidth = 10; c.strokeStyle = '#3e4852'; c.beginPath(); c.moveTo(4, 21); c.lineTo(20, 12); c.moveTo(4, -21); c.lineTo(24, -2); c.stroke()
    const g = (x: number, y: number, w: number, h: number, col = '#2a3036') => { rr(c, x, y, w, h, 3); c.fillStyle = lin(c, 0, y, 0, y + h, shade(col, 0.45), col); c.fill() }
    if (kit === 'assault') { g(8, 5, 44, 8); g(18, 11, 8, 9) }
    if (kit === 'bazoo') { g(-22, 11, 74, 15, '#56613f'); g(44, 9, 9, 19, '#2b311f') }
    if (kit === 'grenadier') { g(8, 5, 32, 13); g(36, 3, 9, 17, '#6d5a2c') }
    if (kit === 'engineer') { g(12, 6, 26, 7, '#8d98a3'); g(34, 1, 9, 17, '#c9d2da') }
    if (kit === 'medic') g(14, 4, 18, 14, '#dfe6ea')
    const helmet = kit === 'engineer' ? '#f0b63a' : kit === 'medic' ? '#eef2f4' : '#626d64'
    c.beginPath(); c.arc(2, 0, 14, 0, 7); c.fillStyle = rad(c, -2, -4, 17, shade(helmet, 0.55), helmet, shade(helmet, -0.5)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.55)'; c.lineWidth = 2; c.stroke()
    rr(c, 9, -7, 6, 14, 3); c.fillStyle = shade(team, 0.55); c.fill()
  })
}

export interface UnitArt { body: HTMLCanvasElement[]; turret?: HTMLCanvasElement; rotor?: { tex: HTMLCanvasElement; x: number }[]; scale: number; muzzle: number }

const UNITS: Record<string, (team: string) => UnitArt> = {
  harvester: team => ({
    scale: 1, muzzle: 60, body: [unit(200, c => {
      tracks(c, 52, 36, 22); plate(c, [-56, -30, 36, -30, 52, -20, 52, 20, 36, 30, -56, 30], '#c98e2c')
      rr(c, -48, -22, 56, 44, 5); c.fillStyle = '#1c140a'; c.fill(); c.fillStyle = rad(c, -20, 0, 30, '#ffb14a', '#a8420f', '#3b1405'); rr(c, -44, -18, 48, 36, 4); c.fill()
      rr(c, 18, -18, 22, 36, 5); c.fillStyle = team; c.fill(); rr(c, 32, -14, 9, 28, 3); c.fillStyle = '#8fe0ff'; c.fill()
      rr(c, 54, -42, 24, 84, 8); c.fillStyle = lin(c, 54, 0, 78, 0, '#6d7782', '#2c333a'); c.fill(); c.fillStyle = '#d7dde3'; for (let y = -38; y < 40; y += 13) { c.beginPath(); c.moveTo(76, y); c.lineTo(90, y + 5); c.lineTo(76, y + 10); c.fill() }
    })],
  }),
  buggy: team => ({
    scale: 1, muzzle: 40, body: [unit(160, c => {
      wheels(c, [-28, 28], 25); plate(c, [-42, -16, -10, -21, 22, -14, 44, -9, 44, 9, 22, 14, -10, 21, -42, 16], mix(HULL, team, 0.45))
      c.strokeStyle = '#2a3037'; c.lineWidth = 5; c.strokeRect(-22, -13, 28, 26); rr(c, 20, -7, 18, 14, 3); c.fillStyle = team; c.fill(); rr(c, -40, -11, 14, 22, 3); c.fillStyle = team; c.fill()
      c.fillStyle = '#fff3c4'; c.fillRect(41, -9, 5, 5); c.fillRect(41, 4, 5, 5)
    })], turret: gun(28, 7, team, true, 13),
  }),
  apcs: team => ({
    scale: 1, muzzle: 48, body: [unit(200, c => {
      wheels(c, [-46, -16, 16, 46], 31); plate(c, [-64, -24, -56, -30, 38, -30, 64, -14, 64, 14, 38, 30, -56, 30, -64, 24], mix('#6f7a62', team, 0.35))
      rr(c, -56, -24, 24, 48, 4); c.fillStyle = team; c.fill(); rr(c, 38, -14, 10, 28, 4); c.fillStyle = '#9fe6ff'; c.fill(); vents(c, -26, -22, 28, 14, 3); vents(c, -26, 9, 28, 14, 3)
    })], turret: gun(32, 8, team, true, 17),
  }),
  tank: team => ({
    scale: 1.05, muzzle: 74, body: [unit(200, c => {
      tracks(c, 58, 33, 24); plate(c, [-54, -28, 40, -28, 58, -16, 58, 16, 40, 28, -54, 28], mix(HULL, team, 0.38))
      rr(c, -50, -23, 20, 46, 4); c.fillStyle = '#2b323a'; c.fill(); vents(c, -48, -19, 16, 38, 5); rr(c, 38, -14, 9, 28, 3); c.fillStyle = team; c.fill()
    })], turret: gun(62, 11, team, false, 27),
  }),
  rtank: team => ({
    scale: 1, muzzle: 50, body: [unit(200, c => {
      tracks(c, 50, 30, 20); plate(c, [-48, -25, 34, -25, 50, -12, 50, 12, 34, 25, -48, 25], mix('#7d7a68', team, 0.4)); rr(c, 32, -11, 9, 22, 3); c.fillStyle = team; c.fill()
    })], turret: unit(160, c => {
      plate(c, [-30, -25, 30, -25, 30, 25, -30, 25], DARK); rr(c, -26, -4, 40, 8, 2); c.fillStyle = team; c.fill()
      for (const y of [-19, -9, 9, 19]) { c.beginPath(); c.arc(28, y, 6, 0, 7); c.fillStyle = '#0c0f13'; c.fill(); c.beginPath(); c.arc(28, y, 3, 0, 7); c.fillStyle = '#ff8b3d'; c.fill() }
    }),
  }),
  artil: team => ({
    scale: 1.1, muzzle: 96, body: [unit(220, c => {
      tracks(c, 64, 34, 24); plate(c, [-62, -28, 48, -28, 62, -18, 62, 18, 48, 28, -62, 28], mix('#767f5e', team, 0.35)); rr(c, -56, -22, 26, 44, 4); c.fillStyle = '#30372a'; c.fill()
      for (const s of [-1, 1]) { rr(c, -78, s * 24 - 5, 24, 10, 3); c.fillStyle = '#2a3036'; c.fill() }
    })], turret: gun(92, 15, team, false, 27),
  }),
  heli: team => ({
    scale: 1.15, muzzle: 40, body: [unit(200, c => {
      rr(c, -82, -5, 64, 10, 4); c.fillStyle = lin(c, 0, -5, 0, 5, '#aab4bd', '#4d5762'); c.fill(); plate(c, [-86, -20, -74, -20, -70, 20, -82, 20], team)
      c.strokeStyle = '#2a3036'; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-26, s * 24); c.lineTo(34, s * 24); c.stroke() }
      c.beginPath(); c.ellipse(4, 0, 40, 20, 0, 0, 7); c.fillStyle = lin(c, 0, -20, 0, 20, shade(HULL, 0.45), HULL, shade(HULL, -0.45)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.stroke()
      c.beginPath(); c.ellipse(26, 0, 17, 14, 0, 0, 7); c.fillStyle = rad(c, 22, -5, 18, '#d9f7ff', '#4bb4e0', '#10394f'); c.fill(); rr(c, -24, -7, 28, 14, 4); c.fillStyle = team; c.fill()
    })], rotor: [{ tex: rotor(78, 2), x: 0 }],
  }),
  chopper: team => ({
    scale: 1.2, muzzle: 40, body: [unit(220, c => {
      plate(c, [-90, -7, -20, -13, -20, 13, -90, 7], '#5f6b56'); plate(c, [-94, -24, -80, -24, -76, 24, -90, 24], team)
      plate(c, [-14, -46, 8, -46, 14, -18, 14, 18, 8, 46, -14, 46], '#4d5747'); for (const s of [-1, 1]) { rr(c, -12, s * 40 - 8, 34, 16, 6); c.fillStyle = '#262b30'; c.fill(); c.beginPath(); c.arc(22, s * 40, 5, 0, 7); c.fillStyle = '#ff8b3d'; c.fill() }
      plate(c, [-34, -18, 30, -18, 56, -8, 56, 8, 30, 18, -34, 18], '#76836b'); rr(c, 22, -9, 26, 18, 7); c.fillStyle = rad(c, 32, -4, 20, '#d9f7ff', '#3e9cc4', '#10394f'); c.fill(); rr(c, -28, -7, 24, 14, 4); c.fillStyle = team; c.fill()
    })], rotor: [{ tex: rotor(88, 4), x: 0 }],
  }),
  jet: team => ({
    scale: 1.5, muzzle: 50, body: [unit(220, c => {
      plate(c, [-60, -14, -36, -76, -14, -76, 26, -12, 26, 12, -14, 76, -36, 76, -60, 14], '#8a949f'); plate(c, [-84, -34, -66, -34, -44, -10, -44, 10, -66, 34, -84, 34, -74, 0], '#6d7782')
      plate(c, [-72, -13, 40, -13, 88, 0, 40, 13, -72, 13], '#a3adb7'); for (const s of [-1, 1]) plate(c, [-36, s * 74, -14, s * 74, 0, s * 52, -30, s * 52], team)
      c.beginPath(); c.ellipse(34, 0, 20, 7, 0, 0, 7); c.fillStyle = '#5fc4ee'; c.fill(); c.fillStyle = '#ff9440'; c.fillRect(-78, -8, 8, 16)
    })],
  }),
  bomber: team => ({
    scale: 1.75, muzzle: 0, body: [unit(260, c => {
      plate(c, [70, 0, -10, -112, -44, -112, -22, -54, -56, -30, -34, 0, -56, 30, -22, 54, -44, 112, -10, 112], '#59636e'); plate(c, [66, 0, 24, -28, -30, -18, -30, 18, 24, 28], '#76818d')
      for (const s of [-1, 1]) plate(c, [-12, s * 110, -42, s * 110, -32, s * 82, 8, s * 82], team); c.beginPath(); c.ellipse(36, 0, 15, 8, 0, 0, 7); c.fillStyle = '#5fc4ee'; c.fill(); c.fillStyle = '#ff9440'; c.fillRect(-36, -26, 7, 12); c.fillRect(-36, 14, 7, 12)
    })],
  }),
}

export const unitArt: (type: string, owner: number) => UnitArt = memo((type, owner) => {
  if (DEFS[type].kind === 'infantry') return { body: [0, 1, 0, -1].map(s => soldier(TEAM[owner], s, type)), scale: 1.05, muzzle: 50 }
  return UNITS[type](TEAM[owner])
})
