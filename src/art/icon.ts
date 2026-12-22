// Icônes de l’interface, tirées des dessins du jeu.
import { buildingArt } from './buildings.ts'
import { canvas, memo, PX } from './canvas.ts'
import { hotspotArt, rockArt, treeArt } from './scenery.ts'
import { unitArt } from './units.ts'
import { DEFS } from '../data/units.ts'

/** Icône d'interface : l'objet lui-même, recadré. */
export const icon: (type: string, owner?: number) => string = memo((type: string, owner = 0) => {
  const S = 128, [cv, c] = canvas(S, S), d = DEFS[type]; c.imageSmoothingQuality = 'high'
  const put = (t: HTMLCanvasElement, x: number, y: number, k: number, rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.drawImage(t, -t.width / 2, -t.height / 2); c.restore() }
  if (d.kind === 'building') {
    const a = buildingArt(type, owner), m = Math.max(a.w, a.h) * PX, k = (S * 0.92) / m, ox = S / 2 - (a.w * PX * k) / 2, oy = S / 2 - (a.h * PX * k) / 2 + a.height * k * 0.3
    put(a.tex, S / 2, oy + (a.h * PX * k) / 2, k)
    for (const p of a.parts) if (!p.add) put(p.tex, ox + p.x * k, oy + p.y * k, k)
    if (a.turret) for (const t of [...a.barrels!.map(b => b.frames[0]), a.turret]) put(t, S / 2 - 12, S / 2 + 8, k * (type === 'cannon' ? 0.85 : 1.1), -0.7)
  } else if (d.kind === 'neutral') put(type === 'tree' ? treeArt(1, '#5f8a34') : type.includes('hotspot') ? hotspotArt(type === 'weakhotspot') : rockArt(2, type === 'rocksfield'), S / 2, S / 2, type === 'rocksfield' ? 0.26 : type === 'tree' ? 0.62 : 0.5)
  else {
    const a = unitArt(type, owner), k = d.kind === 'infantry' ? 1.35 : (S * 1.02) / a.body[0].width
    put(a.body[0], S / 2, S / 2, k, -0.7); if (a.turret) put(a.turret, S / 2, S / 2, k, -0.7); for (const r of a.rotor ?? []) put(r.tex, S / 2, S / 2, k * 0.8, 0.3)
  }
  return cv.toDataURL()
})
