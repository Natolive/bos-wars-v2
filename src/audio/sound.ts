// Bruitages et voix d'origine de Bos Wars (GPL v2+), et petits signaux synthétisés.
import table from '../data/sounds.json' with { type: 'json' }

export type Moment = 'selected' | 'acknowledge' | 'ready' | 'help' | 'dead' | 'attack' | 'work'
const { common, ...types } = table
const byType: Record<string, Partial<Record<Moment, string>>> = types
/** Délai minimal entre deux annonces, en secondes : elles ne se chevauchent pas. */
const ANNOUNCE_GAP = 1.8

let ctx: AudioContext | null = null
let master: GainNode
let muted = localStorage.getItem('muted') === '1'
let answering: AudioBufferSourceNode | null = null
const buffers = new Map<string, AudioBuffer>(), last = new Map<string, number>()

/** Fichier joué par un type d'unité ou de bâtiment à un moment donné. */
export const soundOf = (type: string, moment: Moment) => byType[type]?.[moment]
export const isMuted = () => muted

export function setMuted(m: boolean) {
  muted = m
  localStorage.setItem('muted', m ? '1' : '0')
  if (ctx) master.gain.value = m ? 0 : 1
}

/** Le navigateur n'autorise le son qu'après un clic. */
export async function unlock() {
  if (ctx) return void ctx.resume()
  const audio = ctx = new AudioContext()
  master = audio.createGain()
  master.gain.value = muted ? 0 : 1
  master.connect(audio.destination)
  const names = new Set(Object.values(table).flatMap(moments => Object.values(moments)))
  // Un fichier manquant ne prive pas des autres.
  await Promise.allSettled([...names].map(async n => {
    const answer = await fetch(`${import.meta.env.BASE_URL}sounds/${n}.mp3`)
    if (answer.ok) buffers.set(n, await audio.decodeAudioData(await answer.arrayBuffer()))
  }))
}

/** Vrai si `key` n'a pas servi depuis `gap` secondes, et le note. */
function ready(key: string, gap: number) {
  if (!ctx || ctx.currentTime - (last.get(key) ?? -gap) < gap) return false
  last.set(key, ctx.currentTime)
  return true
}

function start(name: string, volume: number, pan: number, rate: number) {
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), p = ctx!.createStereoPanner()
  s.buffer = buffers.get(name)!
  s.playbackRate.value = rate
  g.gain.value = volume
  p.pan.value = Math.max(-1, Math.min(1, pan))
  s.connect(g).connect(p).connect(master)
  s.start()
  return s
}

/** Bruitage situé sur le terrain, ou commun (`click`, `impact`…), à la hauteur un peu variable. */
export function effect(name: string | undefined, volume: number, pan = 0, gap = 0.06) {
  const file = name && ((common as Record<string, string>)[name] ?? name)
  if (file && buffers.has(file) && volume >= 0.02 && ready(file, gap)) start(file, volume, pan, 0.92 + Math.random() * 0.16)
}

/** Réponse d'une unité ou annonce ; faux si ce type n'a rien à dire. Une nouvelle réponse coupe la précédente. */
export function voice(type: string, moment: 'selected' | 'acknowledge' | 'ready' | 'help') {
  const file = soundOf(type, moment)
  if (!file) return false
  if (!buffers.has(file)) return true
  if (moment === 'ready' || moment === 'help') {
    if (ready('announce', ANNOUNCE_GAP)) start(file, 0.45, 0, 1)
  } else if (ready('answer', 0.12)) {
    answering?.stop()
    answering = start(file, 0.3, 0, 1)
  }
  return true
}

/** Petit signal d'interface synthétisé. */
export function blip(f: number, dur = 0.07, volume = 0.05) {
  if (!ready('b' + f, 0.08)) return
  const t = ctx!.currentTime, o = ctx!.createOscillator(), g = ctx!.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(f * 1.35, t + dur)
  g.gain.setValueAtTime(volume, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start()
  o.stop(t + dur)
}
