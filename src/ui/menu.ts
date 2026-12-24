// Écran d'accueil : choix de la carte, des adversaires et de la vitesse.
import { LEVELS } from '../ai/levels.ts'
import { TEAM } from '../art/canvas.ts'
import { unlock } from '../audio/sound.ts'
import { basesOf, CATALOG } from '../data/catalog.ts'
import { startMatch } from '../game/match.ts'
import { game, type MatchConfig } from '../game/state.ts'
import type { Spot } from '../net/protocol.ts'
import { palette } from '../render/side.ts'
import { $, el } from './dom.ts'
import { createGame, setupLobby } from './lobby.ts'
import { paintMap } from './minimap.ts'
import { restoreSpeed, setSpeed, speedLabel, SPEEDS } from './speed.ts'

const CHOICES = [5, 3, 1].map((l): [string, string] => [String(l), LEVELS[l].name])
const MAX_BOTS = Math.max(...Object.values(CATALOG).map(m => m.data.stored.length)) - 1
/** Base tenue par chaque bot : le premier prend la plus éloignée, le deuxième, allié par défaut, la plus proche. */
function seats(map: string) {
  const [me, ...others] = basesOf(CATALOG[map].data), far = others.map((b, i) => ({ seat: i + 1, d: Math.hypot(b.x - me.x, b.y - me.y) })).sort((a, b) => a.d - b.d)
  return [far.pop()!, ...far].map(b => b.seat)
}

function choices(target: HTMLElement, name: string, options: [value: string, label: string][], checked: string) {
  target.append(...options.map(([value, label]) =>
    el(`<label><input type="radio" name="${name}" value="${value}" ${value === checked ? 'checked' : ''}>${label}</label>`)))
}

/** Le premier bot est toujours présent et toujours ennemi : une partie a ainsi toujours un adversaire. */
function botRow(i: number) {
  const row = el(`<div class="bot"><span><i class="dot"></i>Bot ${i + 1}</span><div class="seg level" role="group" aria-label="Niveau du bot ${i + 1}"></div></div>`)
  choices(row.querySelector('.level')!, `level${i}`, i ? [['0', 'Aucun'], ...CHOICES] : CHOICES, '3')
  if (!i) row.append(el('<span class="side">Contre vous</span>'))
  else {
    const side = el(`<div class="seg side" role="group" aria-label="Camp du bot ${i + 1}"></div>`)
    choices(side, `side${i}`, [['0', 'Avec vous'], ['1', 'Contre']], i === 1 ? '0' : '1')
    row.append(side)
  }
  return row
}

const KINDS: [string, string][] = [['', 'Toutes'], ['new', 'Nouvelles'], ['old', 'Bos Wars 2.8'], ['scenario', 'Scénarios']]
const COUNTS: [string, string][] = [['', 'Tous'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5 et +']]
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Fenêtre de choix de la carte. Les boutons radio restent dans le formulaire ; renvoie la fonction qui applique les filtres. */
function setupPicker(read: (name: string) => string) {
  const picker = $<HTMLDialogElement>('#picker'), search = $<HTMLInputElement>('#search')
  const paint = new IntersectionObserver(seen => {
    for (const { isIntersecting, target } of seen) if (isIntersecting) {
      paint.unobserve(target)
      const id = (target as HTMLElement).dataset.map!, { data } = CATALOG[id]
      paintMap(target as HTMLCanvasElement, id, Math.ceil(240 / Math.max(data.w, data.h)), palette(0, data.stored.map((_, i) => i)).map(c => TEAM[c]))
    }
  }, { root: $('#maps'), rootMargin: '200px' })
  const cards = Object.entries(CATALOG).map(([id, map]) => {
    const { title, stored, w, h } = map.data
    const card = el(`<label><input type="radio" name="map" value="${id}" ${id === game.config.map ? 'checked' : ''}><canvas data-map="${id}"></canvas><b>${title}</b><small>${stored.length} joueurs, ${w} × ${h}</small></label>`)
    card.title = map.blurb
    // Les flèches parcourent les cartes ; un clic, lui, choisit et referme.
    card.onclick = e => { if (!(e.target instanceof HTMLInputElement)) setTimeout(() => picker.close()) }
    paint.observe(card.querySelector('canvas')!)
    const kind = map.scenario ? 'scenario' : map.old ? 'old' : 'new'
    return { id, card, kind, players: stored.length, text: plain(`${title} ${id} ${map.blurb}`) }
  })
  $('#maps').append(...cards.map(c => c.card))
  choices($('#counts'), 'count', COUNTS, '')
  choices($('#kinds'), 'kind', KINDS, '')

  const filter = () => {
    const words = plain(search.value).split(/\s+/), count = Number(read('count')), kind = read('kind')
    let shown = 0
    for (const c of cards) {
      c.card.hidden = !((!count || (count === 5 ? c.players >= 5 : c.players === count)) && (!kind || c.kind === kind) && words.every(w => c.text.includes(w)))
      shown += +!c.card.hidden
    }
    $('#found').textContent = shown ? `${shown} carte${shown > 1 ? 's' : ''}` : 'Aucune carte ne correspond. Élargissez les filtres.'
  }
  search.oninput = filter
  filter()
  $('#choose').textContent = `Choisir parmi ${cards.length} cartes`
  $('#choose').onclick = () => {
    picker.showModal()
    const current = picker.querySelector<HTMLInputElement>('input[name=map]:checked')!
    current.closest('label')!.scrollIntoView({ block: 'center' })
    current.focus()
  }
  $('#picked').onclick = () => picker.close()
  picker.onclick = e => { if (e.target === picker) picker.close() } // à côté de la fenêtre
  picker.onkeydown = e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); if (e.target.name === 'map') picker.close() } } // sinon le formulaire lance la partie
  return filter
}

export function setupMenu() {
  const form = $<HTMLFormElement>('#setup')
  const read = (name: string) => new FormData(form).get(name) as string
  const filter = setupPicker(read)
  const rows = Array.from({ length: MAX_BOTS }, (_, i) => botRow(i))
  $('#bots').append(...rows)
  choices($('#mode'), 'mode', [['solo', 'Chacun pour soi'], ['teams', 'En équipes']], 'solo')
  choices($('#speeds'), 'speed', SPEEDS.map(s => [String(s), speedLabel(s)]), '')
  restoreSpeed()

  /** Toutes les bases ; la mienne est la première, et en ligne un bot normal la tient si je m'assois ailleurs. */
  const spots = () => {
    const list: Spot[] = [{ level: 3, team: 0 }], solo = read('mode') === 'solo' || CATALOG[read('map')].data.stored.length < 3
    seats(read('map')).forEach((seat, i) => { list[seat] = { level: Number(read(`level${i}`)), team: solo ? seat : i ? Number(read(`side${i}`)) : 1 } })
    return list
  }
  const setup = (): MatchConfig => ({ map: read('map'), bots: spots().slice(1).map(s => (s.level ? s : null)) })
  const update = () => {
    const { map, bots } = setup(), { blurb, data, old, scenario } = CATALOG[map], several = bots.length > 1, places = seats(map)
    const colors = palette(0, [0, ...bots.map(b => b?.team ?? -1)])
    $('#place h3').textContent = data.title
    $('#facts').textContent = `${data.stored.length} joueurs, ${data.w} × ${data.h} cases${scenario ? ', scénario de Bos Wars 2.8' : old ? ', carte de Bos Wars 2.8' : ''}`
    $('#blurb').textContent = blurb
    paintMap($<HTMLCanvasElement>('#preview'), map, Math.ceil(320 / Math.max(data.w, data.h)), colors.map((c, i) => (i && !bots[i - 1] ? null : TEAM[c])))
    $('#modes').hidden = !several
    rows.forEach((row, i) => {
      const bot = bots[places[i] - 1]
      row.hidden = i >= bots.length
      row.classList.toggle('absent', !bot)
      row.classList.toggle('teams', several && read('mode') === 'teams')
      row.querySelector<HTMLElement>('.dot')!.style.background = bot ? TEAM[colors[places[i]]] : ''
    })
  }
  form.onchange = e => { filter(); if (e.target !== $('#search')) update() }
  $('#random').onclick = () => {
    const others = [...form.querySelectorAll<HTMLInputElement>('input[name=map]:not(:checked)')]
    others[Math.floor(Math.random() * others.length)].checked = true
    update()
  }
  update()
  setupLobby(() => createGame(read('map'), Number(read('speed')), spots()))
  form.onsubmit = e => {
    e.preventDefault()
    void unlock()
    setSpeed(Number(read('speed')))
    startMatch(setup())
  }
}
