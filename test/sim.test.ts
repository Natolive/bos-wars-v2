import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AI } from '../src/ai/ai.ts'
import { CATALOG } from '../src/data/catalog.ts'
import { MAPS } from '../src/data/maps.ts'
import { BIOMES } from '../src/art/biomes.ts'
import { DEFS } from '../src/data/units.ts'
import { canHit, damage } from '../src/sim/combat.ts'
import { applyCommand } from '../src/sim/commands.ts'
import { requested } from '../src/sim/economy.ts'
import { overlapsPlan, plannedBuilds } from '../src/sim/orders.ts'
import { Sim } from '../src/sim/sim.ts'
import { HZ, type MapData } from '../src/sim/types.ts'

const maps = Object.fromEntries(Object.entries(CATALOG).map(([id, m]) => [id, m.data]))
const flat = (units: MapData['units'], w = 30, h = 30): MapData => ({ title: '', w, h, tiles: 'g'.repeat(w * h), units, stored: [[5000, 5000], [5000, 5000]] })
const V: MapData['units'] = [['vault', 0, 0, 0], ['vault', 1, 24, 24]]
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * HZ; i++) s.step() }

test('débit demandé : proportions du coût respectées', () => {
  assert.deepEqual(requested([40, 20], [1000, 250]), [40, 10])
  assert.deepEqual(requested([40, 20], [1600, 1350]), [24, 20])
  assert.deepEqual(requested([40, 20], [5000, 0]), [40, 0])
})

test('un soldat coûte 1000/250 et prend 25 s', () => {
  const s = new Sim(flat([...V, ['camp', 0, 10, 10]]))
  s.train(s.owned(0).find(e => e.type === 'camp')!.id, 'assault')
  run(s, 24); assert.equal(s.owned(0).filter(e => e.type === 'assault').length, 0)
  run(s, 2); assert.equal(s.owned(0).filter(e => e.type === 'assault').length, 1)
  assert.ok(Math.abs(s.players[0].stored[0] / HZ - 4000) < 5)
  assert.ok(Math.abs(s.players[0].stored[1] / HZ - 4750) < 5)
})

test('sans énergie, la production ralentit au rythme de la centrale', () => {
  const s = new Sim(flat([...V, ['camp', 0, 10, 10], ['powerplant', 0, 20, 5]]))
  s.players[0].stored = [0, 5000 * HZ]
  s.train(s.owned(0).find(e => e.type === 'camp')!.id, 'assault')
  run(s, 45); assert.equal(s.owned(0).filter(e => e.type === 'assault').length, 0)
  run(s, 8); assert.equal(s.owned(0).filter(e => e.type === 'assault').length, 1)
})

test('construction : pompe sur point chaud, puis production, puis point chaud rendu', () => {
  const s = new Sim(flat([...V, ['engineer', 0, 8, 8], ['weakhotspot', -1, 12, 8]]))
  const e = s.owned(0).find(e => e.type === 'engineer')!
  assert.equal(s.canPlace('magmapump', 12, 8, 0), true)
  assert.equal(s.canPlace('powerplant', 11, 7, 0), false)
  s.order([e.id], { t: 'build', type: 'magmapump', tx: 12, ty: 8 })
  run(s, 30)
  const pump = s.owned(0).find(e => e.type === 'magmapump')!
  assert.equal(pump.progress, -1); assert.equal(pump.hp, 250); assert.equal(s.players[0].prod[1], 6)
  s.destroy(pump.id)
  assert.ok([...s.ents.values()].some(e => e.type === 'weakhotspot'))
})

test('récolte : un arbre donne 5000 énergie puis disparaît', () => {
  const s = new Sim(flat([...V, ['engineer', 0, 8, 8], ['tree', -1, 10, 8]]))
  s.players[0].stored = [0, 0]
  const tree = [...s.ents.values()].find(e => e.type === 'tree')!
  s.order([s.owned(0).find(e => e.type === 'engineer')!.id], { t: 'harvest', id: tree.id })
  run(s, 130)
  assert.equal(s.get(tree.id), undefined)
  assert.ok(Math.abs(s.players[0].stored[0] / HZ - 5000) < 5)
})

test('dégâts : blindage, perforation et part aléatoire', () => {
  const s = new Sim(flat(V))
  for (let i = 0; i < 200; i++) {
    assert.equal(damage(s, DEFS.assault, DEFS.tank), 1)
    const d = damage(s, DEFS.tank, DEFS.tank); assert.ok(d >= 21 && d <= 41, String(d))
  }
})

test('combat : un tank bat trois soldats ; un grenadier ignore les avions', () => {
  const s = new Sim(flat([...V, ['tank', 0, 12, 12], ['assault', 1, 16, 12], ['assault', 1, 16, 13], ['assault', 1, 16, 14]]))
  run(s, 40)
  assert.equal(s.owned(1).filter(e => e.type === 'assault').length, 0)
  assert.ok(s.owned(0).some(e => e.type === 'tank'))
  const a = new Sim(flat([...V, ['grenadier', 0, 12, 12], ['heli', 1, 14, 12]]))
  assert.equal(canHit(DEFS.grenadier, a.owned(1).find(e => e.type === 'heli')!), false)
})

test('déplacement : contourne un mur, un groupe arrive entier', () => {
  const m = flat([...V, ...Array.from({ length: 12 }, (_, i) => ['assault', 0, 8 + (i % 4), 8 + (i >> 2)] as MapData['units'][0])])
  const t = [...m.tiles]; for (let y = 4; y < 30; y++) t[y * 30 + 16] = 'x'
  m.tiles = t.join('')
  const s = new Sim(m), ids = s.owned(0).filter(e => e.type === 'assault').map(e => e.id)
  s.order(ids, { t: 'move', x: 21, y: 12 })
  run(s, 40)
  for (const id of ids) { const e = s.get(id)!; assert.ok(Math.hypot(e.x - 21, e.y - 12) < 4, `${e.x},${e.y}`); assert.equal(e.orders.length, 0) }
})

test('victoire quand l’adversaire n’a plus ni bâtiment ni ingénieur', () => {
  const s = new Sim(flat([...V, ['assault', 1, 15, 15]]))
  s.destroy(s.owned(1).find(e => e.type === 'vault')!.id); run(s, 2)
  assert.equal(s.winner, 0)
})

for (const [id, { data }] of Object.entries(MAPS)) test(`carte ${id} : équitable, bases et points chauds accessibles à pied`, () => {
  const s = new Sim(data), all = [...s.ents.values()], e = s.owned(0).find(e => e.type === 'engineer')!
  const reach = (g: { tx: number; ty: number; def: { size: [number, number] } }) => { const p = s.paths.find(e, g.tx, g.ty, 0.9, ...g.def.size); return p.length > 0 && s.dist(p.at(-2)!, p.at(-1)!, g as never) < 1.5 }
  assert.ok(reach(s.owned(1).find(e => e.type === 'vault')!), 'base adverse')
  const spots = all.filter(e => e.type.endsWith('hotspot'))
  assert.ok(spots.length >= 14, `${spots.length} points chauds`)
  for (const g of spots) assert.ok(reach(g), `point chaud ${g.tx},${g.ty}`)
  for (let i = 0; i < data.tiles.length; i++) assert.equal(data.tiles[i], data.tiles[data.tiles.length - 1 - i])
})

test('carte pont : le pont est le seul passage, et personne ne peut le boucher', () => {
  const m = MAPS.pont.data, cut = { ...m, tiles: m.tiles.replaceAll('r', 'w') }
  const crosses = (map: MapData) => { const s = new Sim(map), [a, b] = [0, 1].map(p => s.owned(p).find(e => e.type === 'engineer')!); return s.region(a.x | 0, a.y | 0) === s.region(b.x | 0, b.y | 0) }
  assert.equal(crosses(m), true); assert.equal(crosses(cut), false)
  assert.equal(new Sim(m).canPlace('radar', 59, 59), false)
})

test('bâtiments prévus : listés une fois, réservent leur place, annulables un par un', () => {
  const s = new Sim(flat([...V, ['engineer', 0, 10, 10], ['engineer', 0, 11, 10], ['engineer', 1, 20, 20]])), [a, b] = s.owned(0).filter(e => e.type === 'engineer'), foe = s.owned(1).find(e => e.type === 'engineer')!
  const camp = { t: 'build', type: 'camp', tx: 14, ty: 2 } as const, plant = { t: 'build', type: 'powerplant', tx: 2, ty: 14 } as const
  s.order([a.id, b.id], camp); s.order([a.id], plant, true); s.order([foe.id], camp)
  const plans = plannedBuilds(s, 0)
  assert.deepEqual(plans.map(p => [p.type, p.crew.length]), [['camp', 2], ['powerplant', 1]])
  assert.equal(overlapsPlan(plans, 20, 6, [2, 2]), true); assert.equal(overlapsPlan(plans, 21, 2, [2, 2]), false)
  applyCommand(s, 0, { ...camp, t: 'cancelBuild' })
  assert.deepEqual([a.orders, b.orders, foe.orders.length], [[plant], [], 1], 'l’adversaire garde le sien')
  run(s, 20)
  assert.deepEqual(plannedBuilds(s, 0), [], 'un chantier commencé n’est plus prévu')
  assert.ok(s.owned(0).some(e => e.type === 'powerplant'))
})

for (const id of [...Object.keys(MAPS), 'battlefield', 'canyon', 'river', 'volcanic-grounds'].filter(id => maps[id].stored.length === 2))
  test(`partie IA contre IA sur ${id}`, () => {
    const s = new Sim(maps[id], 7), ais = [new AI(s, 0, 1), new AI(s, 1, 1)]
    const t0 = performance.now(); let worst = 0, made = ''
    while (s.winner < 0 && s.tick < 40 * 60 * HZ) {
      const t = performance.now(); s.step(); ais.forEach(x => x.update()); worst = Math.max(worst, performance.now() - t); s.events.length = 0
      if (s.tick % (300 * HZ) === 0) made += `\n  ${s.tick / HZ / 60} min ` + [0, 1].map(p => {
        const c: Record<string, number> = {}; for (const e of s.owned(p)) c[e.type] = (c[e.type] ?? 0) + 1
        return `J${p} ${JSON.stringify(c)} k${s.players[p].kills} +${s.players[p].prod.map(Math.round)}`
      }).join(' | ')
    }
    console.log(`${id}: gagnant ${s.winner} à ${(s.tick / HZ / 60).toFixed(1)} min, ${((performance.now() - t0) / s.tick).toFixed(3)} ms/cycle, pire ${worst.toFixed(1)} ms${made}`)
    for (const e of s.ents.values()) assert.ok(Number.isFinite(e.x + e.y + e.hp), e.type)
    assert.ok(s.players[0].kills + s.players[1].kills > 5, 'les IA doivent se battre')
  })

test('équipes : vue partagée, pas de tir entre alliés, dernière équipe debout gagnante', () => {
  const four: MapData = { ...flat([['vault', 0, 0, 0], ['vault', 1, 24, 0], ['vault', 2, 0, 24], ['vault', 3, 24, 24], ['tank', 0, 12, 12], ['tank', 1, 14, 12], ['tank', 2, 12, 20]]), stored: Array(4).fill([5000, 5000]) }
  const s = new Sim(four, 1, [0, 0, 1, -1]), [a, b] = [0, 1].map(p => s.owned(p).find(e => e.type === 'tank')!)
  assert.equal(s.owned(3).length, 0, 'place vide')
  assert.ok(s.isSeen(s.owned(1)[0], 0), 'je vois ce que voit mon allié')
  applyCommand(s, 0, { t: 'order', ids: [a.id], order: { t: 'attack', id: b.id }, queued: false })
  assert.equal(a.orders.length, 0, 'ordre contre un allié refusé')
  run(s, 3); assert.equal(b.hp, b.def.hp)
  for (const e of s.owned(0)) if (e.type === 'vault') s.destroy(e.id)
  run(s, 1); assert.deepEqual([s.players[0].out, s.owned(0).length, s.winner], [true, 0, -1], 'éliminé, son équipe continue')
  s.destroy(s.owned(2).find(e => e.type === 'vault')!.id)
  run(s, 1); assert.equal(s.winner, 0)
})

for (const id of Object.keys(MAPS).filter(id => maps[id].stored.length === 4)) test(`carte ${id} : quatre places équivalentes et reliées`, () => {
  const { w, tiles } = maps[id], s = new Sim(maps[id]), home = s.owned(0).find(e => e.type === 'engineer')!, zone = s.region(home.x | 0, home.y | 0)
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) assert.equal(tiles[y * w + x], tiles[x * w + w - 1 - y])
  for (let p = 0; p < 4; p++) assert.ok(s.owned(p).filter(e => e.type === 'engineer').every(e => s.region(e.x | 0, e.y | 0) === zone), `joueur ${p}`)
  for (const h of s.ents.values()) if (h.type.endsWith('hotspot')) assert.ok(s.touches(h.tx, h.ty, h.def.size, zone), `point chaud ${h.tx},${h.ty}`)
})

test('cartes de Bos Wars 2.8 : complètes, et chaque bot y lance son économie', () => {
  for (const [id, { data, biome, old }] of Object.entries(CATALOG)) {
    if (!old) continue
    assert.ok(biome in BIOMES, `${id} : ambiance`)
    assert.equal(data.tiles.length, data.w * data.h, `${id} : terrain`)
    const s = new Sim(data, 7), ais = data.stored.map((_, p) => new AI(s, p, 3))
    while (s.tick < 90 * HZ) { s.step(); ais.forEach(x => x.update()); s.events.length = 0 }
    for (const [p, { out, total, made }] of s.players.entries()) assert.ok(!out && total[0] + total[1] + made > 0, `${id} : joueur ${p}`)
  }
})

for (const teams of [[0, 1, 2, 3], [0, 0, 1, 1]]) test(`quatre bots, équipes ${teams} : la partie va au bout`, () => {
  const s = new Sim(maps.vents, 3, teams), ais = teams.map((_, p) => new AI(s, p, 1))
  while (s.winner < 0 && s.tick < 45 * 60 * HZ) { s.step(); ais.forEach(x => x.update()); s.events.length = 0 }
  assert.ok(s.winner >= 0, 'un vainqueur')
})

/** Joue jusqu'à la victoire ou `minutes`, puis compare la valeur de ce que chacun possède. */
function winner(map: string, levels: [number, number], minutes: number) {
  const s = new Sim(maps[map], 7), ais = [0, 1].map(p => new AI(s, p, levels[p]))
  while (s.winner < 0 && s.tick < minutes * 60 * HZ) { s.step(); ais.forEach(x => x.update()); s.events.length = 0 }
  const value = (p: number) => s.owned(p).reduce((n, e) => n + e.def.cost[0] + e.def.cost[1], 0)
  return s.winner >= 0 ? s.winner : +(value(1) > value(0))
}

for (const [strong, weak] of [[1, 3], [3, 5]]) test(`niveaux : ${strong} l'emporte sur ${weak} dans la plupart des parties`, () => {
  const games = ['delta', 'boreal', 'mesa', 'caldera'].flatMap(map => [0, 1].map(side => [map, side] as const))
  const wins = games.filter(([map, side]) => winner(map, side ? [weak, strong] : [strong, weak], 15) === side)
  assert.ok(wins.length >= 6, `victoires : ${wins.join(' ; ')}`)
})

test('IA : tient le terrain avec des pompes et des tourelles loin de sa base', () => {
  const s = new Sim(maps.boreal, 7), ai = new AI(s, 0, 1)
  while (s.tick < 10 * 60 * HZ) { s.step(); ai.update(); s.events.length = 0 }
  const home = s.owned(0).find(e => e.type === 'vault')!, far = s.owned(0).filter(e => e.progress < 0 && Math.hypot(e.x - home.x, e.y - home.y) > 14)
  assert.ok(far.filter(e => e.type === 'magmapump').length >= 3, 'pompes avancées')
  assert.ok(far.filter(e => e.def.range && e.def.kind === 'building').length >= 2, 'avant-postes')
})
