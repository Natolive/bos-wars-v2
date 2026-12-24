// Vrai serveur, vrais clients : les simulations distantes doivent rester identiques.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, test } from 'node:test'
import { attachRooms } from '../server/rooms.ts'
import type { AI } from '../src/ai/ai.ts'
import { MAPS } from '../src/data/maps.ts'
import { botsOf, playTurn, sidesOf } from '../src/game/turns.ts'
import { Client } from '../src/net/client.ts'
import { type EndReason, type Lobby, type Spot, type Start, type ToServer, TURN_TICKS } from '../src/net/protocol.ts'
import { applyCommand, type Command, fingerprint } from '../src/sim/commands.ts'
import { Sim } from '../src/sim/sim.ts'
import { atan2, cos, hypot, sin } from '../src/util/math.ts'

const http = createServer(), { rooms, wss } = attachRooms(http)
await new Promise<void>(r => http.listen(0, r))
const url = `ws://localhost:${(http.address() as AddressInfo).port}/ws`
const opened: Client[] = []
after(() => { for (const c of opened) c.leave(); for (const s of wss.clients) s.terminate(); http.close() })

const until = async (ok: () => unknown, ms = 8000) => {
  for (const end = Date.now() + ms; !ok();) { assert.ok(Date.now() < end, `délai dépassé : ${ok}`); await new Promise(r => setTimeout(r, 5)) }
}

class Player {
  code = ''; start?: Start; sim!: Sim; ais: AI[] = []; lobby?: Lobby; why?: EndReason; waits: string[] = []; prints = new Map<number, number>()
  net: Client
  constructor(hello: ToServer) {
    this.net = new Client(url, hello, {
      onRoom: c => { this.code = c }, onEnd: why => { this.why = why },
      onStart: s => { this.start = s; this.sim = new Sim(MAPS[s.map].data, s.seed, sidesOf(s)); this.ais = botsOf(this.sim, s) },
      onLobby: l => { this.lobby = l },
      onWait: w => { this.waits.push(w?.who ?? 'reprise') },
    })
    opened.push(this.net)
  }
  play() {
    for (let turn; (turn = this.net.turns.shift());) {
      playTurn(this.sim, this.ais, turn)
      for (let i = 0; i < TURN_TICKS; i++) { this.sim.step(); for (const ai of this.ais) ai.update() }
      const h = fingerprint(this.sim)
      this.prints.set(this.sim.tick, h)
      if (this.sim.tick % 30 === 0) this.net.hash(this.sim.tick, h)
    }
  }
  ids(type: string) { return this.sim.owned(this.start!.me).filter(e => e.type === type).map(e => e.id) }
  do(c: Command) { this.net.command(c) }
}

async function pair() {
  const a = new Player({ t: 'create', map: 'delta', speed: 3, spots: [{ level: 3, team: 0 }, { level: 3, team: 1 }] })
  await until(() => a.code)
  const b = new Player({ t: 'join', code: a.code.toLowerCase() })
  await until(() => a.start && b.start)
  return [a, b]
}
const same = (a: Player, b: Player) => { for (const [t, h] of a.prints) if (b.prints.has(t)) assert.equal(h, b.prints.get(t), `cycle ${t}`) }

test('calculs : précis à 1e-9 près', () => {
  for (let i = 0; i < 20000; i++) {
    const a = (i - 10000) / 77, x = Math.cos(i) * 60, y = Math.sin(i * 1.7) * 60
    for (const [got, want] of [[sin(a), Math.sin(a)], [cos(a), Math.cos(a)], [atan2(y, x), Math.atan2(y, x)], [hypot(x, y), Math.hypot(x, y)]]) assert.ok(Math.abs(got - want) < 1e-9)
  }
})

test('commandes : celles d’un tricheur sont ignorées', () => {
  const s = new Sim(MAPS.delta.data, 1), vault = s.owned(1).find(e => e.type === 'vault')!, theirs = s.owned(1).map(e => e.id), mine = s.owned(0).filter(e => e.type === 'engineer').map(e => e.id)
  const before = fingerprint(s), o = (order: unknown, ids: unknown = mine) => ({ t: 'order', ids, order, queued: false })
  for (const c of [
    null, 3, 'x', [], {}, { t: 'destroy', ids: theirs }, { t: 'stop' }, { t: 'train', ids: null, count: 1e9 }, { t: 'rally', ids: mine, x: 'a', y: null },
    { t: 'cancelTrain', id: vault.id, index: 0 }, o({ t: 'move', x: 5, y: 5 }, theirs), o(null), o({ t: 'move', x: NaN, y: 1 }), o({ t: 'harvest', id: vault.id }), o({ t: 'repair', id: vault.id }),
    o({ t: 'attack', id: mine[0] }), o({ t: 'build', type: 'tree', tx: 30, ty: 30 }), o({ t: 'build', type: '__proto__', tx: 1, ty: 1 }), o({ t: 'build', type: 'camp', tx: 1.5, ty: -4 }),
  ]) applyCommand(s, 0, c)
  assert.equal(fingerprint(s), before)
  applyCommand(s, 0, o({ t: 'move', x: 1e9, y: -5 })) // hors carte : ramené au bord
  for (let i = 0; i < 90; i++) s.step()
  assert.notEqual(fingerprint(s), before)
})

test('en ligne : mêmes parties des deux côtés, même après une coupure', async () => {
  const [a, b] = await pair()
  assert.deepEqual([a.start!.me, b.start!.me], [0, 1])
  assert.equal(a.start!.seed, b.start!.seed)
  a.do({ t: 'order', ids: a.ids('engineer'), order: { t: 'move', x: 40, y: 30 }, queued: false })
  b.do({ t: 'order', ids: b.ids('engineer'), order: { t: 'build', type: 'powerplant', tx: 66, ty: 74 }, queued: false })
  b.do({ t: 'train', ids: b.ids('vault'), type: 'engineer', count: 2 })
  await until(() => { a.play(); b.play(); return a.sim.tick > 90 && b.sim.tick > 90 })
  const moved = a.sim.get(a.ids('engineer')[0])!
  assert.ok(moved.px !== moved.x || moved.py !== moved.y, 'l’ordre est appliqué')

  // B perd sa liaison : la partie attend, puis il rattrape.
  ;(b.net as unknown as { ws: WebSocket }).ws.close()
  await until(() => a.waits.includes('other') && b.waits.includes('me'))
  const frozen = a.sim.tick
  await until(() => { a.play(); b.play(); return a.sim.tick > frozen + 120 && b.sim.tick > frozen + 120 })
  assert.equal(a.waits.at(-1), 'reprise'); assert.equal(b.waits.at(-1), 'reprise')
  same(a, b)
  assert.equal(a.why ?? b.why, undefined)
  b.net.leave()
  await until(() => a.why)
  assert.equal(a.why, 'left')
})

test('en ligne : une divergence est détectée, un code inconnu ou complet est refusé', async () => {
  const [a, b] = await pair()
  const [lost, third] = [new Player({ t: 'join', code: 'ZZZZZZ' }), new Player({ t: 'join', code: a.code })]
  await until(() => lost.why && third.why)
  assert.deepEqual([lost.why, third.why], ['unknown', 'full'])
  b.sim.players[0].stored[0]++
  await until(() => { a.play(); b.play(); return a.why && b.why })
  assert.deepEqual([a.why, b.why], ['desync', 'desync'])
})

test('en ligne à plusieurs : places au choix, bots identiques partout, relève d’un joueur parti', async () => {
  const spots: Spot[] = [{ level: 3, team: 0 }, { level: 1, team: 1 }, { level: 0, team: 0 }, { level: 1, team: 1 }]
  const a = new Player({ t: 'create', map: 'vents', speed: 3, spots })
  await until(() => a.lobby)
  a.net.begin() // seul : refusé
  const b = new Player({ t: 'join', code: a.code }), c = new Player({ t: 'join', code: a.code })
  await until(() => a.lobby!.players.length === 3)
  assert.deepEqual(a.lobby!.players.slice(1).sort(), [1, 3], 'les arrivants remplacent les bots')
  const [x, y] = b.lobby!.me === 1 ? [b, c] : [c, b]
  x.net.sit(2); x.net.begin() // il change de place, mais ne peut pas lancer
  y.net.sit(0) // déjà prise
  for (const bad of ['length', '0', -1, 4, null]) y.net.sit(bad as number)
  await until(() => a.lobby!.players.includes(2))
  assert.deepEqual([...a.lobby!.players].sort(), [0, 2, 3])
  assert.equal(a.start, undefined)
  a.net.begin()
  const all = [a, x, y], run = async (ticks: number, who = all) => { const end = who[0].sim.tick + ticks; await until(() => { who.forEach(p => p.play()); return who.every(p => p.sim.tick >= end) }, 15000) }
  await until(() => all.every(p => p.start))
  assert.deepEqual(all.map(p => p.start!.me), [0, 2, 3])
  assert.ok(all.every(p => p.ais.map(ai => ai.me).join() === '1'))
  await run(300)
  y.do(null) // un joueur ne peut pas se faire passer pour parti
  await run(60)
  assert.equal(a.ais.length, 1)
  y.net.leave()
  await until(() => { a.play(); x.play(); return a.ais.length === 2 && x.ais.length === 2 })
  assert.equal(a.ais[1].me, 3)
  await run(600, [a, x])
  same(a, x); same(a, y)
  assert.ok(a.sim.owned(1).length > a.sim.owned(2).length, 'le bot bâtit')
  const late = new Player({ t: 'join', code: a.code })
  await until(() => late.why)
  assert.equal(late.why, 'full')
  assert.equal(a.why ?? x.why, undefined)
  a.net.leave(); x.net.leave()
  await until(() => !rooms.size || [...rooms.values()].every(r => r.code !== a.code))
})

test('salon : le départ d’un invité le libère, celui du créateur le ferme ; places invalides refusées', async () => {
  const spots = [0, 1, 2, 3].map(team => ({ level: 3, team }))
  const a = new Player({ t: 'create', map: 'vents', speed: 1, spots })
  await until(() => a.code)
  const b = new Player({ t: 'join', code: a.code }), c = new Player({ t: 'join', code: a.code })
  await until(() => a.lobby!.players.length === 3)
  c.net.leave()
  await until(() => b.lobby!.players.length === 2)
  a.net.leave()
  await until(() => b.why)
  assert.equal(b.why, 'left')
  for (const bad of [[], spots.slice(0, 1), [null, null], [{ level: 9, team: 0 }, { level: 1, team: 1 }], [{ level: 1, team: -1 }, { level: 1, team: 1 }], 'xx']) {
    const p = new Player({ t: 'create', map: 'vents', speed: 1, spots: bad as Spot[] })
    await until(() => p.why)
    assert.equal(p.why, 'unknown')
  }
})
