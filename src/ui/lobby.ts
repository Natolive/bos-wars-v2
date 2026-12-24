// Parties en ligne : créer, inviter, rejoindre, et prévenir des coupures.
import { LEVELS } from '../ai/levels.ts'
import { TEAM } from '../art/canvas.ts'
import { blip, unlock } from '../audio/sound.ts'
import { CATALOG } from '../data/catalog.ts'
import { startDemo, startOnline } from '../game/match.ts'
import { game } from '../game/state.ts'
import { Client } from '../net/client.ts'
import type { EndReason, Lobby, Spot, ToServer } from '../net/protocol.ts'
import { palette } from '../render/side.ts'
import { openDialog } from './dialogs.ts'
import { $, el } from './dom.ts'
import { paintMap } from './minimap.ts'

const PARAM = 'partie'
const PROBLEM: Record<EndReason, [title: string, text: string]> = {
  left: ['Partie annulée', 'Le créateur de la partie est parti.'],
  lost: ['Connexion perdue', 'Impossible de joindre le serveur. Vérifiez votre connexion puis recommencez.'],
  unknown: ['Partie introuvable', 'Ce code n’existe pas ou plus. Demandez-en un nouveau.'],
  full: ['Partie complète', 'Elle a déjà commencé, toutes les places sont prises, ou le serveur est plein.'],
  desync: ['Partie interrompue', 'Les jeux ne sont plus synchronisés. Rechargez tous la page, puis recommencez.'],
}

function dial(hello: ToServer) {
  let code = ''
  const net: Client = new Client(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`, hello, {
    onRoom: c => { code = c },
    onLobby: lobby => { if (known(lobby)) showLobby(net, code, lobby); else { net.leave(); problem('unknown') } },
    onStart(start) {
      if (!known(start)) { net.leave(); problem('unknown'); return }
      $<HTMLDialogElement>('#dialog').close()
      startOnline(net, start)
      blip(660, 0.2)
    },
    onWait(wait) {
      $('#wait').hidden = !wait
      if (wait) $('#wait').textContent = `${wait.who === 'me' ? 'Connexion perdue, reconnexion' : 'Un joueur est déconnecté, on l’attend'}… ${wait.left} s`
    },
    onEnd(why) {
      $('#wait').hidden = true
      if (game.net !== net) { problem(why); return } // encore dans le salon
      if (game.over || why === 'left') return // forfait : la boucle de jeu conclut, une fois les derniers tours joués
      game.over = game.paused = true
      problem(why)
    },
  })
  return net
}

function problem(why: EndReason) {
  const [title, text] = PROBLEM[why]
  openDialog(`<h2>${title}</h2><p>${text}</p>`, [{ label: 'Retour au menu', run: () => { if (game.mode === 'game') startDemo() }, main: true }])
}

/** Créée par une autre version du jeu, la partie peut porter sur une carte qu'on n'a pas. */
const known = ({ map, spots }: Lobby) => Object.hasOwn(CATALOG, map) && CATALOG[map].data.stored.length === spots.length

export function createGame(map: string, speed: number, spots: Spot[]) {
  void unlock()
  connecting(dial({ t: 'create', map, speed, spots }))
}

const connecting = (net: Client) => openDialog('<h2>Connexion…</h2><p>On rejoint le serveur.</p>', [{ label: 'Annuler', run: () => net.leave() }])

/** Le salon : lien d'invitation, et qui tient chaque base. Redessiné à chaque arrivée, départ ou changement de place. */
function showLobby(net: Client, code: string, { me, map, spots, players }: Lobby) {
  const host = players[0] === me, duel = spots.length === 2, { title, w, h } = CATALOG[map].data
  if (!document.querySelector('#seats')) {
    const link = `${location.origin}/?${PARAM}=${code}`
    openDialog(`<h2>${title}</h2><p id="lobby-state" role="status"></p>
      <div class="invite"><input readonly aria-label="Lien d’invitation" value="${link}"><button type="button" class="main">Copier</button></div>
      <p>Ou donnez le code <b class="code">${code}</b></p>
      <div id="lobby"><canvas></canvas><ul id="seats"></ul></div>`, [
      ...(host && !duel ? [{ label: 'Lancer la partie', run: () => net.begin(), main: true }] : []), { label: host ? 'Annuler' : 'Quitter', run: () => net.leave() }])
    const field = $<HTMLInputElement>('.invite input'), button = $('.invite button')
    button.onclick = async () => {
      field.select()
      try { await navigator.clipboard.writeText(link); button.textContent = 'Lien copié' } catch { /* le lien reste sélectionné, à copier à la main */ }
    }
  }
  const alone = players.length < 2, start = document.querySelector<HTMLButtonElement>('#dialog .btns .main')
  if (start) start.disabled = alone
  $('#lobby-state').textContent = alone ? `Envoyez ce lien à ${duel ? 'votre adversaire : la partie démarre dès son arrivée' : 'vos amis : chacun prendra la place d’un bot'}.`
    : `${players.length} joueurs présents. ${host ? 'Lancez quand tout le monde est là.' : 'Le créateur lance la partie.'}`

  const held = (i: number) => players.includes(i) || spots[i].level > 0
  const colors = palette(me, spots.map((s, i) => (held(i) ? s.team : -1)))
  paintMap($<HTMLCanvasElement>('#lobby canvas'), map, Math.ceil(200 / Math.max(w, h)), spots.map((_, i) => (held(i) ? TEAM[colors[i]] : '#5b6b78')))
  $('#seats').replaceChildren(...spots.map(({ level, team }, i) => {
    const player = players.indexOf(i), who = i === me ? 'Vous' : player >= 0 ? `Joueur ${player + 1}` : duel ? 'Place libre' : level ? `Bot ${LEVELS[level].name.toLowerCase()}` : 'Place vide'
    const row = el(`<li><span><i class="dot" style="background:${held(i) ? TEAM[colors[i]] : ''}"></i>${who}</span><small>${i === me || !held(i) ? '' : team === spots[me].team ? 'Avec vous' : 'Contre vous'}</small></li>`)
    if (player < 0) {
      const take = el('<button type="button">Prendre</button>')
      take.setAttribute('aria-label', `Prendre la base ${i + 1}, ${who.toLowerCase()}`)
      take.onclick = () => net.sit(i)
      row.append(take)
    }
    return row
  }))
}

export function joinGame(code: string) {
  if (!code.trim()) { $('#code').focus(); return }
  void unlock()
  connecting(dial({ t: 'join', code: code.trim() }))
}

/** Boutons du menu, et invitation reçue par lien. */
export function setupLobby(create: () => void) {
  const code = $<HTMLInputElement>('#code')
  $('#create').onclick = create
  $('#join').onclick = () => joinGame(code.value)
  code.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); joinGame(code.value) } } // sinon le formulaire lance un solo
  const invited = new URLSearchParams(location.search).get(PARAM)
  if (!invited) return
  history.replaceState(null, '', location.pathname)
  const text = el('<div><h2>Invitation</h2><p>Un ami vous attend, partie <b class="code"></b>.</p></div>')
  text.querySelector('b')!.textContent = invited.toUpperCase()
  openDialog(text.innerHTML, [{ label: 'Rejoindre', run: () => joinGame(invited), main: true }, { label: 'Plus tard', run: () => {} }])
}
