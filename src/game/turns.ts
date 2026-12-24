// Ce que tous les navigateurs d'une partie en ligne doivent faire à l'identique : asseoir les bots et jouer les tours.
import { AI } from '../ai/ai.ts'
import type { Start, Turn } from '../net/protocol.ts'
import { applyCommand } from '../sim/commands.ts'
import type { Sim } from '../sim/sim.ts'

/** Niveau du bot qui remplace un joueur parti. */
const RELIEF = 3

/** Équipe de chaque base, -1 pour celles que personne ne tient. */
export const sidesOf = ({ spots, players }: Start) => spots.map((s, i) => (s.level || players.includes(i) ? s.team : -1))

export const botsOf = (sim: Sim, { spots, players }: Start) =>
  spots.flatMap((s, i) => (s.level && !players.includes(i) ? [new AI(sim, i, s.level)] : []))

export function playTurn(sim: Sim, ais: AI[], turn: Turn) {
  for (const [player, command] of turn) {
    if (command !== null) applyCommand(sim, player, command)
    else if (!sim.players[player].out) {
      ais.push(new AI(sim, player, RELIEF))
      sim.events.push({ t: 'left', player })
    }
  }
}
