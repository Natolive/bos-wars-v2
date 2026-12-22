// Unités, dessinées tournées vers la droite puis pivotées par le moteur de rendu.
import { type C, canvas, lin, memo, mix, rad, rr, shade, TEAM } from './canvas.ts'
import { bolts, box, DARK, gun, hatch, HULL, plate, rotor, tracks, vents, unit, wheels } from './shapes.ts'
import { DEFS } from '../data/units.ts'

/** Caisse à chenilles, en trois images dont les patins défilent. */
const tracked = (size: number, draw: (c: C, phase: number) => void) => [0, 1 / 3, 2 / 3].map(p => unit(size, c => draw(c, p)))

/** Joint de tôle. */
function seam(c: C, ...pts: number[]) {
  c.strokeStyle = 'rgba(8,12,18,.5)'; c.lineWidth = 1.6; c.beginPath()
  for (let i = 0; i < pts.length; i += 4) { c.moveTo(pts[i], pts[i + 1]); c.lineTo(pts[i + 2], pts[i + 3]) }
  c.stroke()
}

function lights(c: C, x: number, y: number) {
  for (const s of [-1, 1]) { rr(c, x, s * y - 3, 5, 6, 2); c.fillStyle = '#fff3c4'; c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 1; c.stroke() }
}

/** Antenne fouet inclinée vers l'arrière. */
function whip(c: C, x: number, y: number) {
  c.strokeStyle = '#15191e'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y - 7); c.stroke(); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fillStyle = '#39424b'; c.fill()
}

function soldier(team: string, step: number, kit: string): HTMLCanvasElement {
  return unit(120, c => {
    for (const s of [-1, 1]) { rr(c, -9 + step * s * 12, s * 11 - 7, 24, 14, 7); c.fillStyle = '#20252b'; c.fill() }
    if (kit === 'engineer') { box(c, -32, -15, 20, 30, 0, '#d99b2b', 5) } else if (kit === 'medic') { box(c, -32, -15, 20, 30, 0, '#eef2f4', 5); c.fillStyle = '#e8414e'; c.fillRect(-24, -9, 5, 18); c.fillRect(-30, -2.5, 17, 5) } else box(c, -30, -13, 16, 26, 0, '#39424c', 5)
    c.beginPath(); c.ellipse(0, 0, 17, 27, 0, 0, 7); c.fillStyle = lin(c, -12, -27, 10, 27, shade(team, 0.25), shade(team, -0.25), shade(team, -0.6)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.stroke()
    // gilet, épaulières et poches
    rr(c, -9, -13, 17, 26, 5); c.fillStyle = 'rgba(14,20,27,.45)'; c.fill()
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(1, s * 20, 9, 7, 0, 0, 7); c.fillStyle = lin(c, 0, s * 20 - 7, 0, s * 20 + 7, shade(team, 0.5), shade(team, -0.35)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.5)'; c.lineWidth = 1.5; c.stroke() }
    // bras et équipement
    c.lineCap = 'round'; c.lineWidth = 10; c.strokeStyle = '#3e4852'; c.beginPath(); c.moveTo(4, 21); c.lineTo(20, 12); c.moveTo(4, -21); c.lineTo(24, -2); c.stroke()
    const g = (x: number, y: number, w: number, h: number, col = '#2a3036') => { rr(c, x, y, w, h, 3); c.fillStyle = lin(c, 0, y, 0, y + h, shade(col, 0.45), col); c.fill() }
    if (kit === 'assault') { g(8, 5, 44, 8); g(18, 11, 8, 9); g(22, 1, 12, 5, '#4a545e'); g(48, 6, 8, 6, '#14181c') }
    if (kit === 'bazoo') { g(-22, 11, 74, 15, '#56613f'); g(44, 9, 9, 19, '#2b311f'); g(-6, 9, 4, 19, '#2b311f'); g(10, 4, 10, 6); g(-26, 10, 6, 17, '#2b311f') }
    if (kit === 'grenadier') { g(8, 5, 32, 13); g(36, 3, 9, 17, '#6d5a2c'); for (const y of [-13, -5, 3]) { c.beginPath(); c.arc(-24, y + 4, 4.5, 0, 7); c.fillStyle = '#7a8a4a'; c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 1.2; c.stroke() } }
    if (kit === 'engineer') { g(12, 6, 26, 7, '#8d98a3'); g(34, 1, 9, 17, '#c9d2da'); g(-30, -9, 14, 5, '#5b4420'); g(-30, 4, 14, 5, '#5b4420') }
    if (kit === 'medic') g(14, 4, 18, 14, '#dfe6ea')
    const helmet = kit === 'engineer' ? '#f0b63a' : kit === 'medic' ? '#eef2f4' : '#626d64'
    c.beginPath(); c.arc(2, 0, 14, 0, 7); c.fillStyle = rad(c, -2, -4, 17, shade(helmet, 0.55), helmet, shade(helmet, -0.5)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.55)'; c.lineWidth = 2; c.stroke()
    c.strokeStyle = 'rgba(8,12,18,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-11, 0); c.lineTo(8, 0); c.stroke()
    rr(c, 9, -7, 6, 14, 3); c.fillStyle = shade(team, 0.55); c.fill(); c.fillStyle = '#fff'; c.fillRect(12, -5, 1.6, 4)
  })
}

export interface UnitArt { body: HTMLCanvasElement[]; turret?: HTMLCanvasElement; rotor?: { tex: HTMLCanvasElement; x: number }[]; scale: number; muzzle: number }

const UNITS: Record<string, (team: string) => UnitArt> = {
  harvester: team => ({
    scale: 1, muzzle: 60, body: tracked(200, (c, p) => {
      tracks(c, 52, 36, 22, p); plate(c, [-56, -30, 36, -30, 52, -20, 52, 20, 36, 30, -56, 30], '#c98e2c')
      rr(c, -48, -22, 56, 44, 5); c.fillStyle = '#1c140a'; c.fill(); c.fillStyle = rad(c, -20, 0, 30, '#ffb14a', '#a8420f', '#3b1405'); rr(c, -44, -18, 48, 36, 4); c.fill()
      rr(c, 18, -18, 22, 36, 5); c.fillStyle = team; c.fill(); rr(c, 32, -14, 9, 28, 3); c.fillStyle = '#8fe0ff'; c.fill()
      rr(c, 54, -42, 24, 84, 8); c.fillStyle = lin(c, 54, 0, 78, 0, '#6d7782', '#2c333a'); c.fill(); c.fillStyle = '#d7dde3'; for (let y = -38; y < 40; y += 13) { c.beginPath(); c.moveTo(76, y); c.lineTo(90, y + 5); c.lineTo(76, y + 10); c.fill() }
      seam(c, 12, -29, 12, 29, -52, -26, -52, 26); c.strokeStyle = '#8b7a4a'; c.lineWidth = 6; c.beginPath(); c.moveTo(42, -24); c.lineTo(56, -34); c.moveTo(42, 24); c.lineTo(56, 34); c.stroke(); hatch(c, 22, 0, 8, '#c98e2c'); lights(c, 47, 20)
      c.fillStyle = 'rgba(20,14,8,.7)'; for (const x of [-32, -18]) c.fillRect(x, -19, 3, 38)
    }),
  }),
  buggy: team => ({
    scale: 1, muzzle: 40, body: [unit(160, c => {
      wheels(c, [-28, 28], 25); plate(c, [-42, -16, -10, -21, 22, -14, 44, -9, 44, 9, 22, 14, -10, 21, -42, 16], mix(HULL, team, 0.45))
      c.strokeStyle = '#2a3037'; c.lineWidth = 5; c.strokeRect(-22, -13, 28, 26); rr(c, 20, -7, 18, 14, 3); c.fillStyle = team; c.fill(); rr(c, -40, -11, 14, 22, 3); c.fillStyle = team; c.fill()
      lights(c, 40, 8); c.lineWidth = 3; c.strokeStyle = '#aab4bd'; c.beginPath(); c.moveTo(-22, -13); c.lineTo(6, 13); c.moveTo(-22, 13); c.lineTo(6, -13); c.stroke(); seam(c, 10, -15, 10, 15); whip(c, -34, -8)
      c.strokeStyle = '#59636e'; c.lineWidth = 4; for (const x of [-28, 28]) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x, 20); c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1 }
    })], turret: gun(28, 7, team, true, 13),
  }),
  apcs: team => ({
    scale: 1, muzzle: 48, body: [unit(200, c => {
      wheels(c, [-46, -16, 16, 46], 31); plate(c, [-64, -24, -56, -30, 38, -30, 64, -14, 64, 14, 38, 30, -56, 30, -64, 24], mix('#6f7a62', team, 0.35))
      rr(c, -56, -24, 24, 48, 4); c.fillStyle = team; c.fill(); rr(c, 38, -14, 10, 28, 4); c.fillStyle = '#9fe6ff'; c.fill(); vents(c, -26, -22, 28, 14, 3); vents(c, -26, 9, 28, 14, 3)
      seam(c, -30, -29, -30, 29, 30, -29, 30, 29, -56, 0, -32, 0); hatch(c, 20, -17, 6); hatch(c, 20, 17, 6); lights(c, 58, 11); whip(c, -50, -24); c.fillStyle = '#4c5644'; for (const s of [-1, 1]) { rr(c, -20, s * 27 - 4, 34, 8, 2); c.fill() }
    })], turret: gun(32, 8, team, true, 17),
  }),
  tank: team => ({
    scale: 1.05, muzzle: 74, body: tracked(200, (c, p) => {
      tracks(c, 58, 33, 24, p); plate(c, [-54, -28, 40, -28, 58, -16, 58, 16, 40, 28, -54, 28], mix(HULL, team, 0.38))
      rr(c, -50, -23, 20, 46, 4); c.fillStyle = '#2b323a'; c.fill(); vents(c, -48, -19, 16, 38, 5); rr(c, 38, -14, 9, 28, 3); c.fillStyle = team; c.fill()
      seam(c, 30, -27, 30, 27, -28, -27, -28, 27); lights(c, 50, 14); hatch(c, 36, -20, 5); whip(c, -44, 22)
      for (const s of [-1, 1]) { rr(c, -24, s * 25 - 4, 42, 8, 2); c.fillStyle = '#55606b'; c.fill(); c.strokeStyle = 'rgba(8,12,18,.5)'; c.lineWidth = 1.2; c.stroke(); rr(c, -62, s * 15 - 4, 10, 8, 3); c.fillStyle = '#20252b'; c.fill() }
    }), turret: gun(62, 11, team, false, 27),
  }),
  rtank: team => ({
    scale: 1, muzzle: 50, body: tracked(200, (c, p) => {
      tracks(c, 50, 30, 20, p); plate(c, [-48, -25, 34, -25, 50, -12, 50, 12, 34, 25, -48, 25], mix('#7d7a68', team, 0.4)); rr(c, 32, -11, 9, 22, 3); c.fillStyle = team; c.fill(); seam(c, 28, -24, 28, 24); lights(c, 43, 11); vents(c, -46, -18, 12, 36, 5)
    }), turret: unit(160, c => {
      plate(c, [-30, -25, 30, -25, 30, 25, -30, 25], DARK); seam(c, -30, -13, 26, -13, -30, 13, 26, 13, -14, -25, -14, 25); bolts(c, -22, -19, 0, 1); bolts(c, -22, 19, 0, 1); rr(c, -26, -4, 40, 8, 2); c.fillStyle = team; c.fill()
      for (const y of [-19, -9, 9, 19]) { c.beginPath(); c.arc(28, y, 6, 0, 7); c.fillStyle = '#0c0f13'; c.fill(); c.beginPath(); c.arc(28, y, 3, 0, 7); c.fillStyle = '#ff8b3d'; c.fill() }
    }),
  }),
  artil: team => ({
    scale: 1.1, muzzle: 96, body: tracked(220, (c, p) => {
      tracks(c, 64, 34, 24, p); plate(c, [-62, -28, 48, -28, 62, -18, 62, 18, 48, 28, -62, 28], mix('#767f5e', team, 0.35)); rr(c, -56, -22, 26, 44, 4); c.fillStyle = '#30372a'; c.fill()
      for (const s of [-1, 1]) { rr(c, -78, s * 24 - 5, 24, 10, 3); c.fillStyle = '#2a3036'; c.fill(); rr(c, -20, s * 25 - 4, 50, 8, 2); c.fillStyle = '#5c6549'; c.fill() }
      seam(c, 34, -27, 34, 27, -26, -27, -26, 27); lights(c, 55, 15); hatch(c, 44, 0, 6); whip(c, -50, -22)
      for (const y of [-14, -5, 4, 13]) { rr(c, -52, y - 3, 18, 6, 3); c.fillStyle = '#c79a45'; c.fill() } // obus
    }), turret: gun(92, 15, team, false, 27),
  }),
  heli: team => ({
    scale: 1.15, muzzle: 40, body: [unit(200, c => {
      rr(c, -82, -5, 64, 10, 4); c.fillStyle = lin(c, 0, -5, 0, 5, '#aab4bd', '#4d5762'); c.fill(); plate(c, [-86, -20, -74, -20, -70, 20, -82, 20], team)
      c.strokeStyle = '#2a3036'; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-26, s * 24); c.lineTo(34, s * 24); c.stroke() }
      c.beginPath(); c.ellipse(4, 0, 40, 20, 0, 0, 7); c.fillStyle = lin(c, 0, -20, 0, 20, shade(HULL, 0.45), HULL, shade(HULL, -0.45)); c.fill(); c.strokeStyle = 'rgba(8,12,18,.6)'; c.lineWidth = 2.5; c.stroke()
      c.beginPath(); c.ellipse(26, 0, 17, 14, 0, 0, 7); c.fillStyle = rad(c, 22, -5, 18, '#d9f7ff', '#4bb4e0', '#10394f'); c.fill(); rr(c, -24, -7, 28, 14, 4); c.fillStyle = team; c.fill(); seam(c, 8, -19, 8, 19, -20, -16, -20, 16); c.strokeStyle = 'rgba(8,12,18,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 0); c.lineTo(42, 0); c.stroke(); vents(c, -18, -17, 16, 7, 2); vents(c, -18, 10, 16, 7, 2)
      for (const s of [-1, 1]) { rr(c, 6, s * 21 - 3, 26, 6, 2); c.fillStyle = '#2a3036'; c.fill() } seam(c, -60, -5, -60, 5, -44, -5, -44, 5)
    })], rotor: [{ tex: rotor(78, 2), x: 0 }],
  }),
  chopper: team => ({
    scale: 1.2, muzzle: 40, body: [unit(220, c => {
      plate(c, [-90, -7, -20, -13, -20, 13, -90, 7], '#5f6b56'); plate(c, [-94, -24, -80, -24, -76, 24, -90, 24], team)
      plate(c, [-14, -46, 8, -46, 14, -18, 14, 18, 8, 46, -14, 46], '#4d5747'); for (const s of [-1, 1]) { rr(c, -12, s * 40 - 8, 34, 16, 6); c.fillStyle = '#262b30'; c.fill(); c.beginPath(); c.arc(22, s * 40, 5, 0, 7); c.fillStyle = '#ff8b3d'; c.fill() }
      plate(c, [-34, -18, 30, -18, 56, -8, 56, 8, 30, 18, -34, 18], '#76836b'); rr(c, 22, -9, 26, 18, 7); c.fillStyle = rad(c, 32, -4, 20, '#d9f7ff', '#3e9cc4', '#10394f'); c.fill(); rr(c, -28, -7, 24, 14, 4); c.fillStyle = team; c.fill(); seam(c, 14, -17, 14, 17, -8, -17, -8, 17, -60, -10, -60, 10); vents(c, -30, -16, 18, 7, 2); vents(c, -30, 9, 18, 7, 2); rr(c, 50, -3, 16, 6, 2); c.fillStyle = '#2a3036'; c.fill()
    })], rotor: [{ tex: rotor(88, 4), x: 0 }],
  }),
  jet: team => ({
    scale: 1.5, muzzle: 50, body: [unit(220, c => {
      plate(c, [-60, -14, -36, -76, -14, -76, 26, -12, 26, 12, -14, 76, -36, 76, -60, 14], '#8a949f'); plate(c, [-84, -34, -66, -34, -44, -10, -44, 10, -66, 34, -84, 34, -74, 0], '#6d7782')
      plate(c, [-72, -13, 40, -13, 88, 0, 40, 13, -72, 13], '#a3adb7'); for (const s of [-1, 1]) plate(c, [-36, s * 74, -14, s * 74, 0, s * 52, -30, s * 52], team)
      c.beginPath(); c.ellipse(34, 0, 20, 7, 0, 0, 7); c.fillStyle = '#5fc4ee'; c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(38, -2.5, 10, 2, 0, 0, 7); c.fill(); c.fillStyle = '#20252b'; c.fillRect(-80, -10, 9, 20); c.fillStyle = '#ff9440'; c.fillRect(-81, -7, 7, 14)
      seam(c, -30, -13, -30, 13, 8, -13, 8, 13, 58, -8, 58, 8, -34, -18, -26, -66, -34, 18, -26, 66, -10, -20, -10, -64, -10, 20, -10, 64)
      for (const s of [-1, 1]) { rr(c, -30, s * 40 - 4, 42, 8, 3); c.fillStyle = '#e6ebef'; c.fill(); c.fillStyle = '#d8434a'; c.fillRect(6, s * 40 - 4, 5, 8); rr(c, -4, s * 14 - 4, 20, 8, 3); c.fillStyle = '#20252b'; c.fill() }
    })],
  }),
  bomber: team => ({
    scale: 1.75, muzzle: 0, body: [unit(260, c => {
      plate(c, [70, 0, -10, -112, -44, -112, -22, -54, -56, -30, -34, 0, -56, 30, -22, 54, -44, 112, -10, 112], '#59636e'); plate(c, [66, 0, 24, -28, -30, -18, -30, 18, 24, 28], '#76818d')
      for (const s of [-1, 1]) plate(c, [-12, s * 110, -42, s * 110, -32, s * 82, 8, s * 82], team); c.beginPath(); c.ellipse(36, 0, 15, 8, 0, 0, 7); c.fillStyle = '#5fc4ee'; c.fill(); c.fillStyle = '#ff9440'; c.fillRect(-36, -26, 7, 12); c.fillRect(-36, 14, 7, 12)
      seam(c, 16, -20, -34, -96, 16, 20, -34, 96, -22, -54, 30, -58, -22, 54, 30, 58, -30, 0, 14, 0, 10, -24, 10, 24); for (const s of [-1, 1]) { vents(c, -8, s * 38 - 6, 24, 12, 3); hatch(c, -14, s * 72, 6, '#59636e') }
      rr(c, -24, -9, 30, 18, 3); c.fillStyle = 'rgba(12,16,22,.55)'; c.fill()
    })],
  }),
}

export const unitArt: (type: string, owner: number) => UnitArt = memo((type, owner) => {
  if (DEFS[type].kind === 'infantry') return { body: [0, 1, 0, -1].map(s => soldier(TEAM[owner], s, type)), scale: 1.05, muzzle: 50 }
  return UNITS[type](TEAM[owner])
})

/** L'unité complète, tourelle et rotor compris, tournée vers le bas : c'est ainsi qu'on la voit à l'atelier. */
export const assembledArt: (type: string, owner: number) => HTMLCanvasElement = memo((type, owner) => {
  const a = unitArt(type, owner), s = a.body[0].width, [cv, c] = canvas(s, s)
  c.translate(s / 2, s / 2); c.rotate(Math.PI / 2)
  for (const t of [a.body[0], a.turret, ...(a.rotor ?? []).map(r => r.tex)]) if (t) c.drawImage(t, -t.width / 2, -t.height / 2)
  return cv
})
