// Champ de vision et condition de victoire.
import { isStatic, type Ent } from './types.ts'
import type { World } from './world.ts'

export function updateVision(world: World) {
  world.players.forEach((p, pi) => {
    if (p.team < 0 || world.players.findIndex(o => o.team === p.team) < pi) return // vue déjà calculée avec un coéquipier
    p.visible.fill(0)
    for (const e of world.ents.values()) {
      if (!world.allied(e.owner, pi)) continue
      const s = e.def.kind === 'building'
      const r = (e.progress >= 0 ? 1 : e.def.sight) + 0.5
      const x0 = s ? e.tx : e.x | 0, y0 = s ? e.ty : e.y | 0
      const x1 = s ? x0 + e.def.size[0] - 1 : x0, y1 = s ? y0 + e.def.size[1] - 1 : y0
      for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(world.h - 1, y1 + r); y++)
        for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(world.w - 1, x1 + r); x++) {
          const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1)
          if (dx * dx + dy * dy <= r * r) { p.visible[y * world.w + x] = 1; p.explored[y * world.w + x] = 1 }
        }
    }
    for (const e of world.ents.values())
      if (isStatic(e.def) && !(e.seenBy & (1 << p.team)) && world.isSeen(e, pi)) e.seenBy |= 1 << p.team
  })
}

/** Le joueur a-t-il connaissance de cette entité ? Un bâtiment déjà vu reste affiché sous le brouillard. */
export function isKnown(world: World, e: Ent, player: number) {
  if (world.allied(e.owner, player)) return true
  if (e.owner < 0) return !!world.players[player].explored[world.cell(e.x, e.y)]
  return world.isSeen(e, player) || (e.def.kind === 'building' && !!(e.seenBy & (1 << world.players[player].team)))
}

/** Un joueur sans bâtiment ni ingénieur est éliminé ; la dernière équipe debout gagne. */
export function checkEnd(world: World) {
  if (world.winner >= 0) return
  const fallen = world.players.flatMap((p, i) => (p.out || world.owned(i).some(e => e.def.kind === 'building' || e.type === 'engineer') ? [] : [i]))
  if (!fallen.length) return
  for (const player of fallen) { world.players[player].out = true; world.events.push({ t: 'out', player }) }
  const left = new Set(world.players.filter(p => !p.out).map(p => p.team))
  if (left.size < 2) world.winner = left.size ? [...left][0] : world.players[fallen.at(-1)!].team
  else for (const player of fallen) for (const e of world.owned(player)) world.kill(e, null) // plus personne aux commandes
}
