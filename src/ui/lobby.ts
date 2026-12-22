// Parties en ligne : créer, inviter, rejoindre, et prévenir des coupures.
import { blip, unlock } from '../audio/sound.ts'
import { CATALOG } from '../data/catalog.ts'
import { startDemo, startOnline } from '../game/match.ts'
import { game } from '../game/state.ts'
import { Client, type Handlers } from '../net/client.ts'
import type { EndReason, ToServer } from '../net/protocol.ts'
import { openDialog } from './dialogs.ts'
import { $, el } from './dom.ts'

const PARAM = 'partie'
const PROBLEM: Record<EndReason, [title: string, text: string]> = {
  left: ['Partie annulée', 'L’autre joueur est parti.'],
  lost: ['Connexion perdue', 'Impossible de joindre le serveur. Vérifiez votre connexion puis recommencez.'],
  unknown: ['Partie introuvable', 'Ce code n’existe pas ou plus. Demandez-en un nouveau.'],
  full: ['Partie complète', 'Deux joueurs y sont déjà, ou le serveur est plein.'],
  desync: ['Partie interrompue', 'Les deux jeux ne sont plus synchronisés. Rechargez la page tous les deux, puis recommencez.'],
}

function dial(hello: ToServer, onRoom?: Handlers['onRoom']) {
  const net: Client = new Client(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`, hello, {
    onRoom,
    onStart(start) {
      if (!Object.hasOwn(CATALOG, start.map)) { net.leave(); problem('unknown'); return }
      $<HTMLDialogElement>('#dialog').close()
      startOnline(net, start)
      blip(660, 0.2)
    },
    onWait(wait) {
      $('#wait').hidden = !wait
      if (wait) $('#wait').textContent = `${wait.who === 'me' ? 'Connexion perdue, reconnexion' : 'Adversaire déconnecté, on l’attend'}… ${wait.left} s`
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

export function createGame(map: string, speed: number) {
  void unlock()
  const net = dial({ t: 'create', map, speed }, code => {
    const link = `${location.origin}/?${PARAM}=${code}`
    const copy = async () => {
      field.select()
      try { await navigator.clipboard.writeText(link); button.textContent = 'Lien copié' } catch { /* le lien reste sélectionné, à copier à la main */ }
    }
    openDialog(`<h2>En attente</h2><p>Envoyez ce lien à votre adversaire. La partie démarre dès son arrivée, sur ${CATALOG[map].data.title}.</p>
      <div class="invite"><input readonly aria-label="Lien d’invitation" value="${link}"><button type="button" class="main">Copier</button></div>
      <p>Ou donnez-lui le code <b class="code">${code}</b></p>`, [{ label: 'Annuler', run: () => net.leave() }])
    const field = $<HTMLInputElement>('.invite input'), button = $('.invite button')
    button.onclick = copy
  })
}

export function joinGame(code: string) {
  if (!code.trim()) { $('#code').focus(); return }
  void unlock()
  const net = dial({ t: 'join', code: code.trim() })
  openDialog('<h2>Connexion…</h2><p>On rejoint la partie.</p>', [{ label: 'Annuler', run: () => net.leave() }])
}

/** Boutons du menu, et invitation reçue par lien. */
export function setupLobby(read: (name: string) => string) {
  const code = $<HTMLInputElement>('#code')
  $('#create').onclick = () => createGame(read('map'), Number(read('speed')))
  $('#join').onclick = () => joinGame(code.value)
  code.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); joinGame(code.value) } } // sinon le formulaire lance un solo
  const invited = new URLSearchParams(location.search).get(PARAM)
  if (!invited) return
  history.replaceState(null, '', location.pathname)
  const text = el('<div><h2>Invitation</h2><p>Un joueur vous attend pour un duel, partie <b class="code"></b>.</p></div>')
  text.querySelector('b')!.textContent = invited.toUpperCase()
  openDialog(text.innerHTML, [{ label: 'Rejoindre', run: () => joinGame(invited), main: true }, { label: 'Plus tard', run: () => {} }])
}
