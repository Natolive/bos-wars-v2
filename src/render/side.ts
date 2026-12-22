// Le camp depuis lequel on regarde la partie.

/** Mon numéro de joueur et celui de l'adversaire ; en ligne, celui qui rejoint est le joueur 1. */
export let ME = 0
export let ENEMY = 1

export function playAs(player: number) {
  ME = player
  ENEMY = 1 - player
}

/** Jeu de couleurs : je suis toujours bleu, l'adversaire toujours rouge. */
export const team = (owner: number) => (owner === ME ? 0 : 1)
