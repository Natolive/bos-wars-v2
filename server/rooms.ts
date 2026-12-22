// Salons à deux joueurs : apparie, cadence les tours, garde leur historique pour les retours après coupure.
import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Server } from 'node:http'
import { WebSocketServer, type RawData, type WebSocket } from 'ws'
import { GRACE, SPEEDS, TICK_RATE, TURN_TICKS, type EndReason, type ToClient, type ToServer, type Turn } from '../src/net/protocol.ts'

const MAX_ROOMS = 200
/** Octets de commandes gardés par salon ; une longue partie en utilise bien moins. */
const MAX_LOG = 8 << 20
const MAX_AGE = 4 * 3600_000
/** Messages acceptés par seconde et par joueur ; au-delà, on coupe. */
const MAX_RATE = 100
const HEARTBEAT = 10_000
/** Sans caractères qui se confondent (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

interface Seat { token: string; socket: WebSocket | null; lostAt: number }

const say = (socket: WebSocket | null, m: ToClient) => { if (socket?.readyState === 1) socket.send(JSON.stringify(m)) }

class Room {
  readonly code: string
  readonly seats: Seat[] = []
  private map: string
  private speed: number
  private turns: (Turn | null)[] = []
  private pending: Turn = []
  private hashes = new Map<number, number>()
  private timer?: ReturnType<typeof setInterval>
  private born = Date.now()
  private due = 0
  private warnedAt = 0
  private logged = 0
  private onClose: () => void

  constructor(code: string, map: string, speed: number, onClose: () => void) {
    this.code = code
    this.map = map
    this.speed = speed
    this.onClose = onClose
  }

  get started() { return !!this.timer }

  sit(socket: WebSocket) {
    const seat: Seat = { token: randomUUID(), socket, lostAt: 0 }
    this.seats.push(seat)
    say(socket, { t: 'room', code: this.code, token: seat.token })
    if (this.seats.length === 2) this.start()
    return seat
  }

  private start() {
    const seed = randomInt(1e9), period = (TURN_TICKS * 1000) / (TICK_RATE * this.speed)
    this.seats.forEach((s, me) => say(s.socket, { t: 'start', me, map: this.map, speed: this.speed, seed }))
    this.due = performance.now()
    this.timer = setInterval(() => this.beat(period), period)
  }

  /** Avance au rythme de l'horloge, sans dériver ; la partie attend un joueur coupé. */
  private beat(period: number) {
    const now = performance.now(), lost = this.seats.find(s => s.lostAt)
    if (Date.now() - this.born > MAX_AGE) { this.close('lost'); return }
    if (lost) {
      this.due = now
      const left = GRACE - (now - lost.lostAt)
      if (left <= 0) this.close('left')
      else if (now - this.warnedAt > 1000) {
        this.warnedAt = now
        this.tell({ t: 'wait', left: Math.ceil(left / 1000) })
      }
      return
    }
    if (now - this.due > 1000) this.due = now // serveur figé un instant : inutile de rattraper
    for (; this.due <= now; this.due += period) {
      const c = this.pending
      this.pending = []
      this.turns.push(c.length ? c : null)
      this.tell(c.length ? { t: 'turn', c } : { t: 'turn' })
    }
  }

  private tell(m: ToClient) { for (const s of this.seats) say(s.socket, m) }

  receive(seat: Seat, m: ToServer, size: number) {
    if (!this.started) { if (m.t === 'leave') this.close('left'); return }
    this.logged += size
    if (this.logged > MAX_LOG) this.close('lost')
    else if (m.t === 'cmd') this.pending.push([this.seats.indexOf(seat), m.c])
    else if (m.t === 'leave') { seat.socket = null; this.close('left') }
    else if (m.t === 'hash' && Number.isInteger(m.tick)) {
      const other = this.hashes.get(m.tick)
      if (other === undefined) this.hashes.set(m.tick, m.h)
      else if (other !== m.h) this.close('desync')
      else this.hashes.delete(m.tick)
    }
  }

  lose(seat: Seat, socket: WebSocket) {
    if (seat.socket !== socket) return // déjà revenu par une autre liaison
    seat.socket = null
    seat.lostAt = performance.now()
    if (!this.started) this.close('left')
  }

  rejoin(token: string, from: number, socket: WebSocket) {
    const given = Buffer.from(token)
    const seat = this.seats.find(s => given.length === s.token.length && timingSafeEqual(given, Buffer.from(s.token)))
    if (!seat || !this.started || !(from >= 0 && from <= this.turns.length)) return
    const old = seat.socket
    seat.socket = socket
    seat.lostAt = 0
    old?.terminate()
    say(socket, { t: 'turns', list: this.turns.slice(from) })
    return seat
  }

  close(why: EndReason) {
    clearInterval(this.timer)
    this.tell({ t: 'end', why })
    this.onClose()
  }
}

/** Branche le multijoueur sur un serveur HTTP, à l'adresse /ws. */
export function attachRooms(http: Pick<Server, 'on'>) {
  const rooms = new Map<string, Room>()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 })
  http.on('upgrade', (req, socket, head) => {
    if (req.url === '/ws') wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws))
  })

  const create = (map: string, speed: number) => {
    let code: string
    do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); while (rooms.has(code))
    const room = new Room(code, map, speed, () => rooms.delete(code))
    rooms.set(code, room)
    return room
  }

  wss.on('connection', (socket: WebSocket) => {
    let room: Room | undefined, seat: Seat | undefined, alive = true, count = 0, second = 0
    const refuse = (why: EndReason) => { say(socket, { t: 'end', why }); socket.close() }

    const enter = (m: ToServer) => {
      if (m.t === 'create' && typeof m.map === 'string' && m.map.length < 40 && SPEEDS.includes(m.speed)) {
        if (rooms.size >= MAX_ROOMS) return refuse('full')
        room = create(m.map, m.speed)
        seat = room.sit(socket)
      } else if (m.t === 'join' || m.t === 'rejoin') {
        room = rooms.get(String(m.code).toUpperCase())
        if (!room) return refuse('unknown')
        if (m.t === 'join') { if (room.seats.length > 1) return refuse('full'); seat = room.sit(socket) }
        else seat = room.rejoin(String(m.token), m.from, socket)
        if (!seat) refuse('unknown')
      } else refuse('unknown')
    }

    socket.on('message', (data: RawData) => {
      const now = Math.floor(Date.now() / 1000)
      if (now !== second) { second = now; count = 0 }
      if (++count > MAX_RATE) return socket.terminate()
      let m: ToServer
      try { m = JSON.parse(String(data)) } catch { return socket.terminate() }
      if (!m || typeof m !== 'object') return socket.terminate()
      if (room && seat) room.receive(seat, m, String(data).length)
      else enter(m)
    })
    socket.on('error', () => socket.terminate())
    socket.on('pong', () => { alive = true })
    const heart = setInterval(() => {
      if (!alive || !seat) return socket.terminate()
      alive = false
      socket.ping()
    }, HEARTBEAT)
    socket.on('close', () => { clearInterval(heart); if (room && seat) room.lose(seat, socket) })
  })
  return { rooms, wss }
}
