// Le camp depuis lequel on regarde la partie.

/** Mon numéro de joueur ; en ligne, celui qui rejoint est le joueur 1. */
export let ME = 0
let teams = [0, 1]
let colors = [0, 1]

/** `sides` : équipe de chaque joueur, -1 pour une place vide. */
export function playAs(player: number, sides: number[]) {
  ME = player
  teams = sides
  colors = palette(player, sides)
}

export const isFoe = (owner: number) => owner >= 0 && teams[owner] !== teams[ME]

/** Couleur de chaque joueur, indice dans TEAM : je suis toujours bleu, mes alliés verts, le premier ennemi rouge. */
export function palette(me: number, sides: number[]) {
  const allies = [2, 3, 8, 9, 7, 6], foes = [1, 4, 5, 6, 7, 9, 8]
  return sides.map((t, p) => (p === me || t < 0 ? 0 : (t === sides[me] ? allies : foes).shift() ?? 1))
}

export const team = (owner: number) => colors[owner] ?? 0
