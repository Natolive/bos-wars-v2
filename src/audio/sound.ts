// Bruitages d'origine de Bos Wars (GPL v2+).
const NAMES = ['rifle', 'rocket', 'turret', 'impact', 'grenade', 'collapse', 'die'] as const
type Name = (typeof NAMES)[number]
let ctx: AudioContext | null = null
const buffers: Partial<Record<Name, AudioBuffer>> = {}, last: Partial<Record<string, number>> = {}

/** Le navigateur n'autorise le son qu'après un clic. */
export async function unlock() {
  if (ctx) return void ctx.resume()
  ctx = new AudioContext()
  await Promise.all(NAMES.map(async n => { buffers[n] = await ctx!.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}sounds/${n}.wav`)).arrayBuffer()) }))
}
export function play(n: Name, volume: number, pan = 0, gap = 0.06) {
  const b = buffers[n]
  if (!ctx || !b || volume < 0.02 || ctx.currentTime - (last[n] ?? -1) < gap) return
  last[n] = ctx.currentTime
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner()
  s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = volume; p.pan.value = Math.max(-1, Math.min(1, pan))
  s.connect(g).connect(p).connect(ctx.destination); s.start()
}
/** Petit signal d'interface synthétisé. */
export function blip(f: number, dur = 0.07, volume = 0.05) {
  if (!ctx || ctx.currentTime - (last['b' + f] ?? -1) < 0.08) return
  last['b' + f] = ctx.currentTime
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(f * 1.35, ctx.currentTime + dur)
  g.gain.setValueAtTime(volume, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur)
}
