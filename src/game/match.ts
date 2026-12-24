// Lancement et avancement d'une partie.
import { AI } from '../ai/ai.ts'
import { CATALOG } from '../data/catalog.ts'
import type { Client } from '../net/client.ts'
import { type Start, TURN_TICKS } from '../net/protocol.ts'
import { fingerprint } from '../sim/commands.ts'
import { Sim } from '../sim/sim.ts'
import { HZ } from '../sim/types.ts'
import { clearLog, say } from '../ui/log.ts'
import { loadMinimap } from '../ui/minimap.ts'
import { restoreSpeed, setSpeed } from '../ui/speed.ts'
import { botsOf, playTurn, sidesOf } from './turns.ts'
import { camera, game, ME, playAs, renderer, selection, type MatchConfig } from './state.ts'

/** Avance de la partie de démonstration, en secondes. */
const DEMO_HEAD_START = 330
/** En ligne, les jeux comparent leur état à cet intervalle, en cycles. */
const HASH_EVERY = 10 * HZ

function load(map: string, mode: 'menu' | 'game', sides: number[], online?: { net: Client; start: Start }) {
  if (game.net) { // on quitte une partie en ligne
    game.net.leave()
    restoreSpeed()
  }
  const { data } = CATALOG[map], teams = data.stored.map((_, i) => sides[i] ?? -1)
  playAs(online?.start.me ?? 0, teams)
  const sim = new Sim(data, online?.start.seed ?? Math.floor(Math.random() * 1e9), teams)
  Object.assign(game, {
    sim, mode, net: online?.net ?? null, ais: [], played: 0, paused: false, over: false, placing: null, attacking: false, building: false,
    groups: [], alert: null, demolishUntil: 0, panelsDirty: true,
  })
  renderer.load(sim, CATALOG[map].biome)
  loadMinimap(map)
  clearLog()
  document.body.classList.toggle('in-menu', mode === 'menu')
  camera.moveTo(sim.owned(ME).find(e => e.type === 'vault') ?? sim.owned(ME)[0])
  camera.zoom = mode === 'menu' ? 1.7 : 1.35
}

export function startMatch(config: MatchConfig) {
  game.config = config
  load(config.map, 'game', [0, ...config.bots.map(b => b?.team ?? -1)])
  game.ais = config.bots.flatMap((b, i) => (b ? [new AI(game.sim, i + 1, b.level)] : []))
  begin()
}

export function startOnline(net: Client, start: Start) {
  game.config = { ...game.config, map: start.map }
  load(start.map, 'game', sidesOf(start), { net, start })
  game.ais = botsOf(game.sim, start)
  setSpeed(start.speed, false)
  begin()
}

function begin() {
  for (const e of game.sim.owned(ME)) if (e.type === 'engineer') selection.add(e.id)
  say('Construisez une centrale et une pompe à magma pour lancer l’économie.')
}

export const restart = () => startMatch(game.config)

/** L'écran d'accueil montre une vraie partie entre deux IA, déjà bien engagée. */
export function startDemo() {
  load('delta', 'menu', [0, 1])
  game.ais = [new AI(game.sim, ME, 1), new AI(game.sim, 1, 1)]
  for (let i = 0; i < DEMO_HEAD_START * HZ; i++) advance()
}

/** Un cycle de simulation ; faux s'il faut attendre le tour suivant du serveur. */
export function advance() {
  const { net, sim } = game
  if (net && sim.tick % TURN_TICKS === 0) {
    const turn = net.turns.shift()
    if (!turn) return false
    playTurn(sim, game.ais, turn)
  }
  sim.step()
  if (net && sim.tick % HASH_EVERY === 0) net.hash(sim.tick, fingerprint(sim))
  for (const ai of game.ais) ai.update()
  if (game.mode === 'menu') {
    const p = game.sim.players[ME]
    p.visible.fill(1)
    p.explored.fill(1)
  }
  return true
}
