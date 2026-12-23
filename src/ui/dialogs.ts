// Fenêtres de pause et de fin de partie.
import { TEAM, TEAM_NAME } from '../art/canvas.ts'
import { CATALOG } from '../data/catalog.ts'
import { restart, startDemo } from '../game/match.ts'
import { game, isFoe, ME, team } from '../game/state.ts'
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
  const { players, winner } = game.sim, won = forfeit || winner === players[ME].team, alone = players.filter(p => p.team >= 0).length < 3
  const rows = players.map((p, i) => ({ p, i })).filter(({ p }) => p.team >= 0).sort((a, b) => +(b.i === ME) - +(a.i === ME)).map(({ p, i }) => {
    const color = TEAM[team(i)], name = i === ME ? 'Vous' : `${isFoe(i) ? 'Ennemi' : 'Allié'}${alone ? '' : ` ${TEAM_NAME[team(i)].toLowerCase()}`}`
    return `<tr><td><i class="dot" style="background:${color}"></i>${name}</td>${[p.made, p.kills, p.total[0], p.total[1]].map(v => `<td class="num">${fmt(v)}</td>`).join('')}</tr>`
  }).join('')
  const text = forfeit ? 'Votre adversaire a quitté la partie' : won ? (alone ? 'La base ennemie est détruite' : 'Tous vos ennemis sont éliminés') : 'Votre base est tombée'
  openDialog(`<h2>${won ? 'Victoire' : 'Défaite'}</h2><p>${text} après ${duration(game.played)} de combat.</p>
    <table class="scores"><tr><th></th><th>Produits</th><th>Détruits</th><th>Énergie</th><th>Magma</th></tr>${rows}</table>`, [
    ...(game.net ? [{ label: 'Retour au menu', run: startDemo, main: true }] : [{ label: 'Rejouer', run: restart, main: true }, { label: 'Changer de carte', run: startDemo }]),
  ])
}
