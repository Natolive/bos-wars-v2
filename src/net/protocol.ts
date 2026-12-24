// Messages échangés entre les navigateurs et le serveur, qui n'exécute pas le jeu : il numérote les commandes
// des joueurs, les regroupe en tours et les renvoie à chacun. Toutes les simulations, bots compris, restent ainsi identiques.

/** Cycles de simulation par tour. */
export const TURN_TICKS = 3
export const TICK_RATE = 30
export const SPEEDS = [1, 1.5, 2, 3]
/** Délai pour revenir après une coupure, en millisecondes ; la partie attend. */
export const GRACE = 30_000

/** Commandes d'un tour, dans l'ordre où tous doivent les appliquer ; null = ce joueur est parti, un bot le remplace. */
export type Turn = [player: number, command: unknown][]

/** Une base de la carte : son équipe, et le niveau du bot qui la tient tant qu'aucun joueur ne s'y assoit (0 = personne). */
export interface Spot { level: number; team: number }
export const MAX_SPOTS = 8

export type ToServer =
  | { t: 'create'; map: string; speed: number; spots: Spot[] }
  | { t: 'join'; code: string }
  | { t: 'rejoin'; code: string; token: string; from: number }
  /** dans le salon : changer de base, et lancer la partie (créateur seulement) */
  | { t: 'sit'; spot: number }
  | { t: 'begin' }
  | { t: 'cmd'; c: unknown }
  | { t: 'hash'; tick: number; h: number }
  | { t: 'leave' }

/** Le salon : `players` donne la base de chaque joueur, le créateur en premier ; `me` est la mienne. */
export interface Lobby { me: number; map: string; speed: number; spots: Spot[]; players: number[] }
export interface Start extends Lobby { seed: number }

export type EndReason = 'left' | 'desync' | 'lost' | 'unknown' | 'full'

export type ToClient =
  | { t: 'room'; code: string; token: string }
  | ({ t: 'lobby' } & Lobby)
  | ({ t: 'start' } & Start)
  | { t: 'turn'; c?: Turn }
  /** tours manqués pendant une coupure ; null = tour sans commande */
  | { t: 'turns'; list: (Turn | null)[] }
  /** un joueur est coupé ; répété chaque seconde jusqu'à son retour */
  | { t: 'wait'; left: number }
  | { t: 'end'; why: EndReason }
