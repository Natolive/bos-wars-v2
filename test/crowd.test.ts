// Comportement des unités quand la place manque, et réflexes des unités sans ordre.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findSite } from '../src/ai/placement.ts'
import { Sim } from '../src/sim/sim.ts'
import { HZ, type MapData } from '../src/sim/types.ts'

type Units = MapData['units']
/** Carte de 40 × 30 avec les deux bases dans des coins ; `wall` dit où sont les falaises. */
const make = (units: Units, wall: (x: number, y: number) => boolean = () => false) => new Sim({
  title: '', w: 40, h: 30, stored: [[5000, 5000], [5000, 5000]],
  tiles: Array.from({ length: 1200 }, (_, i) => wall(i % 40, Math.floor(i / 40)) ? 'x' : 'g').join(''),
  units: [['vault', 0, 0, 0], ['vault', 1, 34, 24], ...units],
})
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * HZ; i++) s.step() }
const row = (type: string, owner: number, n: number, x: number, y: number, perRow = 4): Units =>
  Array.from({ length: n }, (_, i) => [type, owner, x + (i % perRow), y + Math.floor(i / perRow)])
const of = (s: Sim, type: string, owner = 0) => s.owned(owner).filter(e => e.type === type)

test('des unités à l’arrêt dans un couloir laissent passer les alliées', () => {
  const s = make([...row('tank', 0, 6, 17, 14, 3), ...row('assault', 0, 8, 9, 13)], (x, y) => x >= 14 && x < 24 && (y < 14 || y > 15))
  const ids = of(s, 'assault').map(e => e.id)
  s.order(ids, { t: 'move', x: 29, y: 14 }); run(s, 25)
  assert.equal(ids.filter(i => s.get(i)!.x > 25).length, 8)
})

test('deux groupes alliés se croisent dans un couloir d’une case', () => {
  const s = make([...row('tank', 0, 4, 9, 14, 2), ...row('tank', 0, 4, 27, 14, 2)], (x, y) => x >= 14 && x < 24 && y !== 14)
  const all = of(s, 'tank'), a = all.filter(e => e.x < 14).map(e => e.id), b = all.filter(e => e.x > 24).map(e => e.id)
  s.order(a, { t: 'move', x: 29, y: 14 }); s.order(b, { t: 'move', x: 9, y: 14 }); run(s, 30)
  assert.equal(a.filter(i => s.get(i)!.x > 24).length + b.filter(i => s.get(i)!.x < 14).length, 8)
})

test('un groupe envoyé contre une falaise ne se répartit pas des deux côtés', () => {
  const s = make(row('assault', 0, 40, 8, 9), (x, y) => x >= 20 && x < 22 && y > 1)
  s.order(of(s, 'assault').map(e => e.id), { t: 'move', x: 19, y: 14 }); run(s, 20)
  assert.equal(of(s, 'assault').filter(e => e.x < 20).length, 40)
})

test('des ouvriers trop nombreux sur un arbre enclavé vont en couper un autre', () => {
  // L'arbre (20,14) n'est accessible que par un couloir d'une case.
  const s = make([...row('engineer', 0, 5, 9, 13), ['tree', -1, 20, 14], ['tree', -1, 12, 18]], (x, y) => x >= 14 && x < 24 && y !== 14)
  const tree = [...s.ents.values()].find(e => e.type === 'tree' && e.tx === 20)!
  s.order(of(s, 'engineer').map(e => e.id), { t: 'harvest', id: tree.id }); run(s, 40)
  assert.equal(of(s, 'engineer').filter(e => e.work).length, 5)
})

test('les voisines d’une unité attaquée viennent l’aider, puis reprennent leur poste', () => {
  const s = make([...row('tank', 0, 3, 10, 12, 1), ['assault', 0, 15, 13], ['artil', 1, 23, 13], ['cam', 1, 28, 13]])
  const tanks = of(s, 'tank'), from = tanks.map(e => [e.x, e.y])
  run(s, 60)
  assert.equal(of(s, 'artil', 1).length, 0)
  for (const [i, e] of tanks.entries()) assert.ok(!s.get(e.id) || Math.hypot(e.x - from[i][0], e.y - from[i][1]) < 3, `${e.x},${e.y}`)
})

test('une unité ne sort pas d’une usine dans une poche fermée', () => {
  // Au sud du camp, là où l'on sort d'habitude, une niche sans issue.
  const s = make([['camp', 0, 14, 10]], (x, y) => y >= 15 && y <= 18 && x >= 13 && x <= 21 && !(y < 18 && x > 13 && x < 21))
  s.train(of(s, 'camp')[0].id, 'assault'); run(s, 30)
  const e = of(s, 'assault')[0]
  s.order([e.id], { t: 'move', x: 30, y: 8 }); run(s, 25)
  assert.ok(Math.hypot(e.x - 30, e.y - 8) < 2, `${e.x},${e.y}`)
})

test('IA : trouve une place accessible quand sa base est encombrée', () => {
  // Bande de 7 cases autour du coffre, trop étroite avec les centrales ; le terrain libre est à plus de 18 cases.
  const s = make([['engineer', 0, 7, 3], ['powerplant', 0, 8, 1], ['powerplant', 0, 14, 1]], (x, y) => (y >= 7 && x < 24) && !(y > 20 && x < 10))
  const e = of(s, 'engineer')[0], at = findSite(s, 0, 'vfac', e, s.owned(0))
  assert.ok(at, 'aucune place trouvée')
  s.order([e.id], { t: 'build', type: 'vfac', tx: at[0], ty: at[1] }); run(s, 45)
  assert.equal(of(s, 'vfac').length, 1)
})

test('une unité ne se fige jamais juste hors de portée de son chantier', () => {
  for (let i = 0; i < 40; i++) {
    const s = make([['engineer', 0, 12, 12]]), e = of(s, 'engineer')[0]
    e.x = 13.05 + (i % 8) * 0.12; e.y = 18.02 + Math.floor(i / 8) * 0.2
    s.order([e.id], { t: 'build', type: 'powerplant', tx: 14, ty: 14 }); run(s, 4)
    assert.equal(of(s, 'powerplant').length, 1, `départ ${i}`)
  }
})
