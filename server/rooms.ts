// Salons de deux à huit joueurs : place chacun sur une base, cadence les tours, garde leur historique pour les retours après coupure.
import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Server } from 'node:http'
import { WebSocketServer, type RawData, type WebSocket } from 'ws'
import { GRACE, MAX_SPOTS, SPEEDS, TICK_RATE, TURN_TICKS, type EndReason, type Spot, type ToClient, type ToServer, type Turn } from '../src/net/protocol.ts'

const MAX_ROOMS = 200
/** Octets de commandes gardés par salon ; une longue partie en utilise bien moins. */
const MAX_LOG = 8 << 20
const MAX_AGE = 4 * 3600_000
/** Messages acceptés par seconde et par joueur ; au-delà, on coupe. */
const MAX_RATE = 100
const HEARTBEAT = 10_000
/** Sans caractères qui se confondent (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

interface Seat { token: string; socket: WebSocket | null; lostAt: number; spot: number }

const say = (socket: WebSocket | null, m: ToClient) => { if (socket?.readyState === 1) socket.send(JSON.stringify(m)) }

const whole = (n: unknown, max: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max
const validSpots = (spots: unknown): spots is Spot[] =>
  Array.isArray(spots) && spots.length > 1 && spots.length <= MAX_SPOTS && spots.every(s => whole(s?.level, 5) && whole(s?.team, MAX_SPOTS - 1))

class Room {
  readonly code: string
  /** joueurs présents, le créateur en premier */
  readonly seats: Seat[] = []
  private map: string
  private speed: number
  private spots: Spot[]
  /** bases tenues au lancement, bots compris */
  private sides = 0
  private turns: (Turn | null)[] = []
  private pending: Turn = []
  private hashes = new Map<number, number>()
  private timer?: ReturnType<typeof setInterval>
  private born = Date.now()
  private due = 0
  private warnedAt = 0
  private logged = 0
  private onClose: () => void

  constructor(code: string, map: string, speed: number, spots: Spot[], onClose: () => void) {
    this.code = code
    this.map = map
    this.speed = speed
    this.spots = spots
    this.onClose = onClose
  }

  get started() { return !!this.timer }

  sit(socket: WebSocket) {
    // Le créateur est sur la première base ; les suivants remplacent un bot, ou à défaut comblent une place vide.
    const free = this.spots.map((_, i) => i).filter(i => !this.taken(i)), spot = free.find(i => this.spots[i].level) ?? free[0]
    if (this.started || spot === undefined) return
    const seat: Seat = { token: randomUUID(), socket, lostAt: 0, spot: this.seats.length ? spot : 0 }
    this.seats.push(seat)
    say(socket, { t: 'room', code: this.code, token: seat.token })
    if (this.seats.length === this.spots.length && this.spots.length === 2) this.start() // duel : rien à choisir
    else this.show()
    return seat
  }

  private taken(spot: number) { return this.seats.some(s => s.spot === spot) }

  private state(me: number) { return { me, map: this.map, speed: this.speed, spots: this.spots, players: this.seats.map(s => s.spot) } }

  private show() { for (const s of this.seats) say(s.socket, { t: 'lobby', ...this.state(s.spot) }) }

  /** Départ définitif. En partie, un bot prend la relève ; sauf en duel, où l'autre gagne. */
  private quit(seat: Seat) {
    const host = seat === this.seats[0]
    this.seats.splice(this.seats.indexOf(seat), 1)
    seat.socket = null
    if (!this.seats.length || (this.started ? this.sides === 2 : host)) this.close('left')
    else if (this.started) this.pending.push([seat.spot, null])
    else this.show()
  }

  private start() {
    const seed = randomInt(1e9), period = (TURN_TICKS * 1000) / (TICK_RATE * this.speed)
    this.sides = this.spots.filter((s, i) => s.level || this.taken(i)).length
    for (const s of this.seats) say(s.socket, { t: 'start', ...this.state(s.spot), seed })
    this.due = performance.now()
    this.timer = setInterval(() => this.beat(period), period)
  }

  /** Avance au rythme de l'horloge, sans dériver ; la partie attend un joueur coupé. */
  private beat(period: number) {
    const now = performance.now(), expired = this.seats.filter(s => s.lostAt && now - s.lostAt >= GRACE)
    if (expired.length) { for (const s of expired) this.quit(s); return }
    const lost = this.seats.filter(s => s.lostAt).map(s => s.lostAt)
    if (Date.now() - this.born > MAX_AGE) { this.close('lost'); return }
    if (lost.length) {
      this.due = now
      const left = GRACE - (now - Math.min(...lost))
      if (now - this.warnedAt > 1000) {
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
    if (!this.seats.includes(seat)) return
    if (m.t === 'leave') { this.quit(seat); return }
    if (!this.started) {
      if (m.t === 'sit' && whole(m.spot, this.spots.length - 1) && !this.taken(m.spot)) { seat.spot = m.spot; this.show() }
      else if (m.t === 'begin' && seat === this.seats[0] && this.seats.length > 1) this.start()
      return
    }
    this.logged += size
    if (this.logged > MAX_LOG) this.close('lost')
    else if (m.t === 'cmd') this.pending.push([seat.spot, m.c ?? 0]) // null est réservé aux départs
    else if (m.t === 'hash' && Number.isInteger(m.tick)) {
      const other = this.hashes.get(m.tick)
      if (other === undefined) this.hashes.set(m.tick, m.h)
      else if (other !== m.h) this.close('desync')
    }
  }

  lose(seat: Seat, socket: WebSocket) {
    if (seat.socket !== socket) return // déjà revenu par une autre liaison
    seat.socket = null
    seat.lostAt = performance.now()
    if (!this.started) this.quit(seat)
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

  const create = (map: string, speed: number, spots: Spot[]) => {
    let code: string
    do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); while (rooms.has(code))
    const room = new Room(code, map, speed, spots, () => rooms.delete(code))
    rooms.set(code, room)
    return room
  }

  wss.on('connection', (socket: WebSocket) => {
    let room: Room | undefined, seat: Seat | undefined, alive = true, count = 0, second = 0
    const refuse = (why: EndReason) => { say(socket, { t: 'end', why }); socket.close() }

    const enter = (m: ToServer) => {
      if (m.t === 'create' && typeof m.map === 'string' && m.map.length < 40 && SPEEDS.includes(m.speed) && validSpots(m.spots)) {
        if (rooms.size >= MAX_ROOMS) return refuse('full')
        room = create(m.map, m.speed, m.spots.map(({ level, team }) => ({ level, team })))
        seat = room.sit(socket)
      } else if (m.t === 'join' || m.t === 'rejoin') {
        room = rooms.get(String(m.code).toUpperCase())
        if (!room) return refuse('unknown')
        if (m.t === 'join') { seat = room.sit(socket); if (!seat) return refuse('full') }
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
