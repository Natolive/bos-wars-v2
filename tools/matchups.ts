// Mesure qui bat qui à coût égal, pour l'IA : node tools/matchups.ts > src/ai/matchups.ts
import { price } from '../src/ai/scout.ts'
import { DEFS } from '../src/data/units.ts'
import { Sim } from '../src/sim/sim.ts'
import { HZ, type Ent, type MapData } from '../src/sim/types.ts'

const UNITS = Object.keys(DEFS).filter(t => DEFS[t].range && DEFS[t].kind !== 'building')
const TURRETS = Object.keys(DEFS).filter(t => DEFS[t].range && DEFS[t].kind === 'building')
const W = 60, BUDGETS = [100000, 300000]

/** Part survivante de `a` moins celle de `b`, de -1 à 1. */
function duel(a: string, b: string, budget: number) {
  const units: MapData['units'] = [['vault', 0, 0, 0], ['vault', 1, 54, 54]]
  for (const [type, owner, x, side] of [[a, 0, 22, -1], [b, 1, 38, 1]] as const) {
    const step = DEFS[type].size[0] + (DEFS[type].kind === 'infantry' ? 0 : 1)
    for (let i = 0; i < Math.max(1, Math.round(budget / price(DEFS[type]))); i++) units.push([type, owner, x + side * Math.floor(i / 9) * step, 28 + (i % 9 - 4) * step])
  }
  const s = new Sim({ title: '', w: W, h: W, tiles: 'g'.repeat(W * W), units, stored: [[0, 0], [0, 0]] }, 3)
  const teams = [a, b].map((type, p) => s.owned(p).filter(e => e.type === type))
  for (let i = 0; i < 90 * HZ; i++) {
    if (i % (5 * HZ) === 0) teams.forEach((t, p) => s.order(t.filter(e => !e.dead && !e.auto).map(e => e.id), { t: 'amove', x: p ? 24 : 36, y: 28 }))
    s.step(); s.events.length = 0
  }
  const left = (es: Ent[]) => es.reduce((n, e) => n + (e.dead ? 0 : e.hp / e.def.hp), 0) / es.length
  return left(teams[0]) - left(teams[1])
}
const score = (a: string, b: string) => BUDGETS.reduce((n, c) => n + duel(a, b, c), 0) / BUDGETS.length

const rows = UNITS.map(a => `  ${a}: { ${[...UNITS, ...TURRETS].filter(b => b !== a)
  .map(b => `${b}: ${(DEFS[b].kind === 'building' ? score(a, b) : (score(a, b) - score(b, a)) / 2).toFixed(2)}`).join(', ')} },`)
console.log(`// Produit par tools/matchups.ts : issue des duels à coût égal, de -1 (écrasé) à 1 (écrase).
export const MATCHUPS: Record<string, Record<string, number>> = {\n${rows.join('\n')}\n}`)
