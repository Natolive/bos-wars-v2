// Passage des dessins Canvas aux textures et sprites PixiJS.
import { CanvasSource, Sprite, Texture } from 'pixi.js'
import { PX } from '../art/canvas.ts'
import { glowTex, ringTex, scorchTex, smokeTex } from '../art/effects.ts'

/** Unités d'affichage par case. */
export const T = 32
/** Échelle d'un dessin haute définition ramené à la taille d'affichage. */
export const K = T / PX

const cache = new Map<HTMLCanvasElement, Texture>()

export function texture(c: HTMLCanvasElement, mipmaps = true): Texture {
  let t = cache.get(c)
  if (!t) {
    t = new Texture({ source: new CanvasSource({ resource: c, autoGenerateMipmaps: mipmaps, scaleMode: 'linear' }) })
    cache.set(c, t)
  }
  return t
}

export function sprite(c: HTMLCanvasElement, scale = K) {
  const s = new Sprite(texture(c))
  s.anchor.set(0.5)
  s.scale.set(scale)
  return s
}

export type FxTexture = 'glow' | 'smoke' | 'ring' | 'scorch'
export type FxTextures = Record<FxTexture, Texture>
let fx: FxTextures | undefined
export const fxTextures = (): FxTextures =>
  (fx ??= { glow: texture(glowTex()), smoke: texture(smokeTex()), ring: texture(ringTex()), scorch: texture(scorchTex()) })

/** Halo lumineux additif. */
export function glow(tint: number, size: number) {
  const s = new Sprite(fxTextures().glow)
  s.anchor.set(0.5)
  s.scale.set(size * K * 1.6)
  s.tint = tint
  s.blendMode = 'add'
  return s
}
