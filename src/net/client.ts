// Liaison d'un joueur avec le serveur : reçoit les tours, envoie les commandes, se reconnecte après une coupure.
import { GRACE, type EndReason, type Lobby, type Start, type ToClient, type ToServer, type Turn } from './protocol.ts'

/** Le serveur parle en continu pendant une partie : passé ce silence, la liaison est morte. */
const SILENCE = 5000
const RETRY = 1500

export interface Handlers {
  onRoom?(code: string): void
  /** le salon a changé */
  onLobby?(lobby: Lobby): void
  onStart(start: Start): void
  /** secondes restantes, et qui est coupé ; null = la partie reprend */
  onWait?(wait: { who: 'me' | 'other'; left: number } | null): void
  onEnd(why: EndReason): void
}

export class Client {
  /** Tours reçus et pas encore joués. */
  turns: Turn[] = []
  /** L'adversaire d'un duel est parti ; les tours déjà reçus restent à jouer, ils peuvent contenir la vraie fin. */
  foeLeft = false
  private received = 0
  private url: string
  private handlers: Handlers
  private ws!: WebSocket
  private code = ''
  private token = ''
  private started = false
  private done = false
  private waiting = false
  private heardAt = 0
  /** début de la coupure en cours, 0 = connecté */
  private cutAt = 0
  private watch: ReturnType<typeof setInterval>

  constructor(url: string, hello: ToServer, handlers: Handlers) {
    this.url = url
    this.handlers = handlers
    this.connect(hello)
    this.watch = setInterval(() => { if (this.started && !this.cutAt && Date.now() - this.heardAt > SILENCE) this.cut() }, 1000)
  }

  sit(spot: number) { this.send({ t: 'sit', spot }) }
  begin() { this.send({ t: 'begin' }) }
  command(c: unknown) { this.send({ t: 'cmd', c }) }
  hash(tick: number, h: number) { this.send({ t: 'hash', tick, h }) }

  /** Départ volontaire. */
  leave() {
    if (this.done) return
    this.send({ t: 'leave' })
    this.close()
  }

  private close() {
    this.done = true
    clearInterval(this.watch)
    this.ws.close()
  }

  private end(why: EndReason) {
    if (this.done) return
    this.close()
    this.foeLeft = why === 'left'
    this.handlers.onEnd(why)
  }

  private send(m: ToServer) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)) }

  private connect(hello: ToServer) {
    const ws = this.ws = new WebSocket(this.url)
    this.heardAt = Date.now()
    ws.onopen = () => this.send(hello)
    ws.onmessage = e => { if (ws === this.ws && !this.done) this.read(JSON.parse(e.data)) }
    ws.onclose = () => { if (ws === this.ws) this.cut() }
  }

  /** Liaison perdue : on réessaie jusqu'à ce que le serveur déclare forfait. */
  private cut() {
    if (this.done) return
    if (!this.started) { this.end('lost'); return }
    this.cutAt ||= Date.now()
    const left = GRACE - (Date.now() - this.cutAt)
    if (left <= 0) { this.end('lost'); return }
    this.waiting = true
    this.handlers.onWait?.({ who: 'me', left: Math.ceil(left / 1000) })
    const dead = this.ws
    dead.onclose = null
    dead.close()
    setTimeout(() => {
      if (!this.done && this.ws === dead) this.connect({ t: 'rejoin', code: this.code, token: this.token, from: this.received })
    }, RETRY)
  }

  private read(m: ToClient) {
    this.heardAt = Date.now()
    switch (m.t) {
      case 'room': this.code = m.code; this.token = m.token; this.handlers.onRoom?.(m.code); return
      case 'lobby': this.handlers.onLobby?.(m); return
      case 'start': this.started = true; this.handlers.onStart(m); return
      case 'turn': this.resume(); this.push(m.c); return
      case 'turns': this.cutAt = 0; for (const c of m.list) this.push(c); return
      case 'wait': this.waiting = true; this.handlers.onWait?.({ who: 'other', left: m.left }); return
      case 'end': this.end(m.why)
    }
  }

  private push(c?: Turn | null) { this.turns.push(c ?? []); this.received++ }

  private resume() {
    if (!this.waiting) return
    this.waiting = false
    this.handlers.onWait?.(null)
  }
}
