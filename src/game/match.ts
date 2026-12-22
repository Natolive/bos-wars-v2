// Lancement et avancement d'une partie.
import { AI } from '../ai/ai.ts'
import type { Strategy } from '../ai/scripts.ts'
import { CATALOG } from '../data/catalog.ts'
import { Sim } from '../sim/sim.ts'
import { HZ } from '../sim/types.ts'
import { clearLog, say } from '../ui/log.ts'
import { loadMinimap } from '../ui/minimap.ts'
import { camera, ENEMY, game, ME, renderer, selection, type MatchConfig } from './state.ts'

const STRATEGIES: Strategy[] = ['default', 'rush', 'tankrush']
/** Avance de la partie de démonstration, en secondes. */
const DEMO_HEAD_START = 330

function load(map: string, mode: 'menu' | 'game') {
  const sim = new Sim(CATALOG[map].data, Math.floor(Math.random() * 1e9))
  Object.assign(game, {
    sim, mode, played: 0, paused: false, over: false, placing: null, attacking: false, building: false,
    groups: [], alert: null, demolishUntil: 0, panelsDirty: true,
  })
  renderer.load(sim, map)
  loadMinimap(map)
  clearLog()
  document.body.classList.toggle('in-menu', mode === 'menu')
  camera.moveTo(sim.owned(ME).find(e => e.type === 'vault')!)
  camera.zoom = mode === 'menu' ? 1.7 : 1.35
}

export function startMatch(config: MatchConfig) {
  game.config = config
  load(config.map, 'game')
  const strategy = config.strategy === 'random' ? STRATEGIES[Math.floor(Math.random() * STRATEGIES.length)] : config.strategy
  game.ais = [new AI(game.sim, ENEMY, strategy, config.difficulty)]
  for (const e of game.sim.owned(ME)) if (e.type === 'engineer') selection.add(e.id)
  say('Construisez une centrale et une pompe à magma pour lancer l’économie.')
}

export const restart = () => startMatch(game.config)

/** L'écran d'accueil montre une vraie partie entre deux IA, déjà bien engagée. */
export function startDemo() {
  load('delta', 'menu')
  game.ais = [new AI(game.sim, ME, 'rush', 1), new AI(game.sim, ENEMY, 'default', 1)]
  for (let i = 0; i < DEMO_HEAD_START * HZ; i++) advance()
}

/** Un cycle de simulation. */
export function advance() {
  game.sim.step()
  for (const ai of game.ais) ai.update()
  if (game.mode === 'menu') {
    const p = game.sim.players[ME]
    p.visible.fill(1)
    p.explored.fill(1)
  }
}
