// Messages échangés entre les navigateurs et le serveur, qui n'exécute pas le jeu : il numérote les commandes
// des deux joueurs, les regroupe en tours et les renvoie à chacun. Les deux simulations restent ainsi identiques.

/** Cycles de simulation par tour. */
export const TURN_TICKS = 3
export const TICK_RATE = 30
export const SPEEDS = [1, 1.5, 2, 3]
/** Délai pour revenir après une coupure, en millisecondes ; la partie attend. */
export const GRACE = 30_000

/** Commandes d'un tour, dans l'ordre où tous doivent les appliquer. */
export type Turn = [player: number, command: unknown][]

export type ToServer =
  | { t: 'create'; map: string; speed: number }
  | { t: 'join'; code: string }
  | { t: 'rejoin'; code: string; token: string; from: number }
  | { t: 'cmd'; c: unknown }
  | { t: 'hash'; tick: number; h: number }
  | { t: 'leave' }

export interface Start { me: number; map: string; speed: number; seed: number }

export type EndReason = 'left' | 'desync' | 'lost' | 'unknown' | 'full'

export type ToClient =
  | { t: 'room'; code: string; token: string }
  | ({ t: 'start' } & Start)
  | { t: 'turn'; c?: Turn }
  /** tours manqués pendant une coupure ; null = tour sans commande */
  | { t: 'turns'; list: (Turn | null)[] }
  /** l'adversaire est coupé ; répété chaque seconde jusqu'à son retour */
  | { t: 'wait'; left: number }
  | { t: 'end'; why: EndReason }
