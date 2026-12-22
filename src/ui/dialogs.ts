// Fenêtres de pause et de fin de partie.
import { CATALOG } from '../data/catalog.ts'
import { restart, startDemo } from '../game/match.ts'
import { ENEMY, game, ME } from '../game/state.ts'
import type { Player } from '../sim/types.ts'
import { $, duration, el, fmt } from './dom.ts'

interface Action { label: string; run: () => void; main?: boolean }

const SHORTCUTS = [
  ['Sélection, cadre', 'Clic gauche'],
  ['Déplacer, attaquer, récolter, réparer', 'Clic droit'],
  ['Enchaîner les ordres', 'Maj'],
  ['Attaquer en avançant', 'A'],
  ['Construire', 'B'],
  ['Créer, rappeler un groupe', 'Ctrl + 1–9, 1–9'],
  ['Ingénieur inactif', 'I'],
  ['Dernière alerte', 'Espace'],
  ['Vitesse de jeu', '+ et −'],
  ['Caméra', 'Flèches, bords, clic molette'],
  ['Recycler un bâtiment', 'Alt + clic droit'],
]

export function bindDialogs() {
  $('#dialog').addEventListener('cancel', e => { if (game.over) e.preventDefault(); else onCancel?.() })
}

let onCancel: (() => void) | undefined

/** `cancel` : effet de la touche Échap ; absent, elle choisit la dernière action. */
export function openDialog(html: string, actions: Action[], cancel?: () => void) {
  onCancel = cancel ?? actions.at(-1)!.run
  const dialog = $<HTMLDialogElement>('#dialog'), row = el('<div class="btns"></div>')
  for (const { label, run, main } of actions) {
    const b = el(`<button class="${main ? 'main' : ''}">${label}</button>`)
    b.onclick = () => { dialog.close(); run() }
    row.append(b)
  }
  dialog.innerHTML = html
  dialog.append(row)
  if (!dialog.open) dialog.showModal()
}

const resume = () => { game.paused = false }

export function showPause() {
  if (game.over) return
  game.paused = !game.net // en ligne, la partie continue derrière
  const rows = SHORTCUTS.map(([action, key]) => `<tr><td>${action}</td><td>${key}</td></tr>`).join('')
  openDialog(`<h2>${game.net ? 'Menu' : 'Pause'}</h2><p>${CATALOG[game.config.map].data.title}, ${duration(game.played)}</p><table>${rows}</table>`, [
    { label: 'Reprendre', run: resume, main: true },
    ...(game.net ? [{ label: 'Abandonner', run: startDemo }] : [{ label: 'Recommencer', run: restart }, { label: 'Quitter', run: startDemo }]),
  ], resume)
}

/** `forfeit` : l'adversaire en ligne est parti. */
export function showResult(forfeit = false) {
  game.over = game.paused = true
  const { players, winner } = game.sim, won = forfeit || winner === ME
  const row = (label: string, value: (p: Player) => number) =>
    `<tr><td>${label}</td><td class="num">${fmt(value(players[ME]))}</td><td class="num">${fmt(value(players[ENEMY]))}</td></tr>`
  openDialog(`<h2>${won ? 'Victoire' : 'Défaite'}</h2>
    <p>${forfeit ? 'Votre adversaire a quitté la partie' : won ? 'La base ennemie est détruite' : 'Votre base est tombée'} après ${duration(game.played)} de combat.</p>
    <table><tr><th></th><th>Vous</th><th>Ennemi</th></tr>
    ${row('Unités et bâtiments produits', p => p.made)}${row('Ennemis détruits', p => p.kills)}
    ${row('Énergie produite', p => p.total[0])}${row('Magma produit', p => p.total[1])}</table>`, [
    ...(game.net ? [{ label: 'Retour au menu', run: startDemo, main: true }] : [{ label: 'Rejouer', run: restart, main: true }, { label: 'Changer de carte', run: startDemo }]),
  ])
}
