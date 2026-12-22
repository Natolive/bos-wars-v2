// Toute cible armée doit riposter à ce qui l'attaque, sauf si l'attaquant tire de plus loin qu'elle ne peut voir ou tirer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFS } from '../src/data/units.ts'
import { canHit } from '../src/sim/combat.ts'
import { Sim } from '../src/sim/sim.ts'
import { type Ent, HZ, type MapData } from '../src/sim/types.ts'
import { updateVision } from '../src/sim/vision.ts'

const W = 44, HP = 1e6
const map = (): MapData => ({ title: '', w: W, h: W, tiles: 'g'.repeat(W * W), units: [['vault', 0, 0, 0], ['vault', 1, 38, 38]], stored: [[5000, 5000], [5000, 5000]] })
const armed = Object.keys(DEFS).filter(t => DEFS[t].range)
const hits = (a: string, b: string) => canHit(DEFS[a], { def: DEFS[b] } as Ent)
/** Un bâtiment ne peut pas s'approcher : hors de sa portée ou de sa vue, il subit. */
const outranged = (a: string, b: string) => DEFS[b].kind === 'building' && DEFS[a].range > Math.min(DEFS[b].range, DEFS[b].sight)

for (const a of armed.filter(t => DEFS[t].kind !== 'building')) test(`riposte : tout ce que ${a} attaque lui répond`, () => {
  for (const b of armed) {
    if (!hits(a, b) || !hits(b, a)) continue
    for (let i = 0; i < 8; i++) {
      const s = new Sim(map()), angle = ((i + 0.3) * Math.PI) / 4, corner = DEFS[b].kind === 'building' ? 20 : 21
      const target = s.spawn(b, 0, corner, corner), attacker = s.spawn(a, 1, 21 + Math.cos(angle) * 13, 21 + Math.sin(angle) * 13)
      s.spawn('cam', 1, 21, 33); updateVision(s) // on ne peut attaquer que ce que l'on voit
      target.hp = attacker.hp = HP
      s.order([attacker.id], { t: 'attack', id: target.id })
      for (let t = 0; t < 30 * HZ && (target.hp === HP || attacker.hp === HP); t++) s.step()
      assert.ok(target.hp < HP, `${a} n'a pas touché ${b} (angle ${i})`)
      assert.equal(attacker.hp < HP, !outranged(a, b), `${b} contre ${a} (angle ${i})`)
    }
  }
})
