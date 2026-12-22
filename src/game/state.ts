// État de la partie côté joueur, partagé par les entrées et l'interface.
import type { AI } from '../ai/ai.ts'
import type { Strategy } from '../ai/scripts.ts'
import { Renderer } from '../render/renderer.ts'
import type { Sim } from '../sim/sim.ts'

/** Numéros de joueur. */
export const ME = 0
export const ENEMY = 1

export interface MatchConfig { map: string; strategy: Strategy | 'random'; difficulty: number }

export const renderer = new Renderer()
export const { camera, overlay } = renderer
export const selection = overlay.selection

export const game = {
  sim: undefined as unknown as Sim, // créée par start() avant la première image
  ais: [] as AI[],
  mode: 'menu' as 'menu' | 'game',
  config: { map: 'delta', strategy: 'default', difficulty: 3 } as MatchConfig,
  paused: false,
  over: false,
  /** ×1 est la cadence d'origine */
  speed: 2,
  /** durée de la partie, en secondes réelles */
  played: 0,
  /** bâtiment à poser au prochain clic */
  placing: null as string | null,
  /** le prochain clic donne un ordre d'attaque */
  attacking: false,
  /** la liste des bâtiments est ouverte */
  building: false,
  /** groupes 1 à 9 */
  groups: [] as number[][],
  /** dernière attaque subie hors de l'écran */
  alert: null as { x: number; y: number; tick: number } | null,
  /** cycle jusqu'auquel une seconde pression confirme la démolition */
  demolishUntil: 0,
  /** demande de reconstruire les panneaux de sélection et de commandes */
  panelsDirty: true,
}
