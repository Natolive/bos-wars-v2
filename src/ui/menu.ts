// Écran d'accueil : choix de la carte, de l'adversaire et de la vitesse.
import { unlock } from '../audio/sound.ts'
import { CATALOG } from '../data/catalog.ts'
import { startMatch } from '../game/match.ts'
import { game, type MatchConfig } from '../game/state.ts'
import { $, el } from './dom.ts'
import { setupLobby } from './lobby.ts'
import { paintMap } from './minimap.ts'
import { restoreSpeed, setSpeed, speedLabel, SPEEDS } from './speed.ts'

function choices(target: string, name: string, options: [value: string, label: string][], checked: string) {
  $(target).append(...options.map(([value, label]) =>
    el(`<label><input type="radio" name="${name}" value="${value}" ${value === checked ? 'checked' : ''}>${label}</label>`)))
}

export function setupMenu() {
  const { config } = game, form = $<HTMLFormElement>('#setup'), blurb = el('<p id="blurb"></p>')
  for (const [id, map] of Object.entries(CATALOG)) {
    const card = el(`<label class="${map.old ? 'old' : ''}"><input type="radio" name="map" value="${id}" ${id === config.map ? 'checked' : ''}><canvas></canvas>${map.data.title}</label>`)
    paintMap(card.querySelector('canvas')!, id, 3, true)
    $('#maps').append(card)
  }
  $('#maps').after(blurb)
  choices('#strategy', 'strategy', [['default', 'Équilibré'], ['rush', 'Rush'], ['tankrush', 'Blindés'], ['random', 'Surprise']], config.strategy)
  choices('#difficulty', 'difficulty', [['5', 'Facile'], ['3', 'Normal'], ['1', 'Difficile']], String(config.difficulty))
  choices('#speeds', 'speed', SPEEDS.map(s => [String(s), speedLabel(s)]), '')
  restoreSpeed()

  const read = (name: string) => new FormData(form).get(name) as string
  const describe = () => { blurb.textContent = CATALOG[read('map')].blurb }
  form.onchange = describe
  describe()
  setupLobby(read)
  form.onsubmit = e => {
    e.preventDefault()
    void unlock()
    setSpeed(Number(read('speed')))
    startMatch({ map: read('map'), strategy: read('strategy') as MatchConfig['strategy'], difficulty: Number(read('difficulty')) })
  }
}
