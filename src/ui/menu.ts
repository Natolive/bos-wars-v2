// Écran d'accueil : choix de la carte, des adversaires et de la vitesse.
import { TEAM } from '../art/canvas.ts'
import { unlock } from '../audio/sound.ts'
import { CATALOG } from '../data/catalog.ts'
import { startMatch } from '../game/match.ts'
import { game, type MatchConfig } from '../game/state.ts'
import { palette } from '../render/side.ts'
import { $, el } from './dom.ts'
import { setupLobby } from './lobby.ts'
import { paintMap } from './minimap.ts'
import { restoreSpeed, setSpeed, speedLabel, SPEEDS } from './speed.ts'

const LEVELS: [string, string][] = [['5', 'Facile'], ['3', 'Normal'], ['1', 'Difficile']]
const MAX_BOTS = 3
/** Base tenue par chaque bot : le premier s'installe en face, le deuxième, allié par défaut, à côté. */
const seats = (players: number) => (players === 4 ? [2, 1, 3] : [1, 2])

function choices(target: HTMLElement, name: string, options: [value: string, label: string][], checked: string) {
  target.append(...options.map(([value, label]) =>
    el(`<label><input type="radio" name="${name}" value="${value}" ${value === checked ? 'checked' : ''}>${label}</label>`)))
}

/** Le premier bot est toujours présent et toujours ennemi : une partie a ainsi toujours un adversaire. */
function botRow(i: number) {
  const row = el(`<div class="bot"><span><i class="dot"></i>Bot ${i + 1}</span><div class="seg level" role="group" aria-label="Niveau du bot ${i + 1}"></div></div>`)
  choices(row.querySelector('.level')!, `level${i}`, i ? [['0', 'Aucun'], ...LEVELS] : LEVELS, '3')
  if (!i) row.append(el('<span class="side">Contre vous</span>'))
  else {
    const side = el(`<div class="seg side" role="group" aria-label="Camp du bot ${i + 1}"></div>`)
    choices(side, `side${i}`, [['0', 'Avec vous'], ['1', 'Contre']], i === 1 ? '0' : '1')
    row.append(side)
  }
  return row
}

export function setupMenu() {
  const { config } = game, form = $<HTMLFormElement>('#setup'), blurb = el('<p id="blurb"></p>')
  for (const [id, map] of Object.entries(CATALOG)) {
    const players = map.data.stored.length
    const card = el(`<label class="${map.old ? 'old' : ''}"><input type="radio" name="map" value="${id}" ${id === config.map ? 'checked' : ''}><canvas></canvas><span>${map.data.title}</span><small>${players} joueurs</small></label>`)
    paintMap(card.querySelector('canvas')!, id, 3, palette(0, map.data.stored.map((_, i) => i)).map(c => TEAM[c]))
    $('#maps').append(card)
  }
  $('#maps').after(blurb)
  const rows = Array.from({ length: MAX_BOTS }, (_, i) => botRow(i))
  $('#bots').append(...rows)
  choices($('#mode'), 'mode', [['solo', 'Chacun pour soi'], ['teams', 'En équipes']], 'solo')
  choices($('#speeds'), 'speed', SPEEDS.map(s => [String(s), speedLabel(s)]), '')
  restoreSpeed()

  const read = (name: string) => new FormData(form).get(name) as string
  const setup = (): MatchConfig => {
    const map = read('map'), players = CATALOG[map].data.stored.length, bots: MatchConfig['bots'] = Array(players - 1).fill(null)
    seats(players).slice(0, players - 1).forEach((seat, i) => {
      const level = Number(read(`level${i}`))
      if (level) bots[seat - 1] = { level, team: read('mode') === 'solo' ? seat : i ? Number(read(`side${i}`)) : 1 }
    })
    return { map, bots }
  }
  const update = () => {
    const { map, bots } = setup(), several = bots.length > 1, colors = palette(0, [0, ...bots.map(b => b?.team ?? -1)])
    blurb.textContent = CATALOG[map].blurb
    $('#modes').hidden = !several
    rows.forEach((row, i) => {
      const seat = seats(bots.length + 1)[i]
      row.hidden = i >= bots.length
      row.classList.toggle('absent', !bots[seat - 1])
      row.classList.toggle('teams', several && read('mode') === 'teams')
      row.querySelector<HTMLElement>('.dot')!.style.background = bots[seat - 1] ? TEAM[colors[seat]] : ''
    })
  }
  form.onchange = update
  update()
  setupLobby(read)
  form.onsubmit = e => {
    e.preventDefault()
    void unlock()
    setSpeed(Number(read('speed')))
    startMatch(setup())
  }
}
