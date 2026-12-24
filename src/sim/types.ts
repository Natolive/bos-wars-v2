// Vocabulaire de la simulation.
import type { Def } from '../data/units.ts'

export const HZ = 30

export const TILE = 32

export interface MapData {
  title: string; w: number; h: number; tiles: string
  units: [type: string, owner: number, x: number, y: number][]
  stored: [number, number][]
}

export type Order =
  | { t: 'move'; x: number; y: number }
  | { t: 'amove'; x: number; y: number }
  | { t: 'attack'; id: number }
  | { t: 'build'; type: string; tx: number; ty: number }
  | { t: 'repair'; id: number }
  | { t: 'harvest'; id: number }

export interface Ent {
  id: number; type: string; def: Def
  /** -1 = neutre */
  owner: number
  x: number; y: number; px: number; py: number
  /** case haut-gauche (objets fixes) */
  tx: number; ty: number
  hp: number
  /** ressources restantes, à l'échelle ×30 */
  held: [number, number]
  dir: number; aim: number
  orders: Order[]
  /** cible choisie automatiquement */
  auto: number
  path: number[]; pathKey: string; repath: number; moving: boolean
  /** secondes passées à vouloir avancer sans y parvenir, mesurées depuis `probe` */
  stuck: number; probe: { x: number; y: number; tick: number }
  /** poste quitté pour combattre sans en avoir reçu l'ordre ; l'unité y revient */
  post: { x: number; y: number } | null
  /** phase du cycle d'attaque, -1 = prêt */
  phase: number
  /** chantier : coût déjà payé ; -1 = terminé */
  progress: number
  efficiency: number
  under: string
  queue: string[]; trained: number
  rally: { x: number; y: number } | null
  /** débit demandé / obtenu cette seconde */
  want: [number, number] | null; got: [number, number]
  /** cible sur laquelle l'unité travaille ce cycle */
  work: number
  fix: number
  /** équipes qui ont déjà vu cet objet fixe, un bit chacune */
  seenBy: number
  lastHit: number
  dead: boolean
}

export interface Shot {
  x: number; y: number; sx: number; sy: number; ex: number; ey: number
  px: number; py: number; t: number; dur: number
  src: Ent; target: number; missile: string
}

export type Ev =
  | { t: 'fire'; e: Ent; x: number; y: number; missile: string }
  | { t: 'impact'; x: number; y: number; missile: string }
  | { t: 'die'; e: Ent }
  | { t: 'ready'; e: Ent }
  | { t: 'built'; e: Ent }
  | { t: 'hurt'; e: Ent }
  | { t: 'heal'; e: Ent }
  | { t: 'out'; player: number }
  /** en ligne : ce joueur est parti, un bot prend sa base */
  | { t: 'left'; player: number }

export interface Player {
  /** les joueurs d'une même équipe partagent la vue et ne se tirent pas dessus ; -1 = place vide */
  team: number
  /** éliminé, ou absent dès le départ */
  out: boolean
  stored: [number, number]; cap: [number, number]
  prod: [number, number]; want: [number, number]; used: [number, number]
  visible: Uint8Array; explored: Uint8Array
  kills: number; lost: number; made: number; total: [number, number]
}

export const isStatic = (d: Def) => d.kind === 'building' || d.kind === 'neutral'

export const isHotspot = (type: string) => type.endsWith('hotspot')
