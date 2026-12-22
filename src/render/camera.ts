// Position, zoom et secousses de la vue. Les coordonnées du monde sont en cases.
import { T } from './textures.ts'

const MIN_ZOOM = 0.55
const MAX_ZOOM = 3

export class Camera {
  x = 0
  y = 0
  zoom = 1.35
  /** taille de l'écran, tenue à jour par le moteur de rendu */
  width = 0
  height = 0
  private shake = 0

  moveTo(p: { x: number; y: number }) {
    this.x = p.x
    this.y = p.y
  }

  toWorld(sx: number, sy: number) {
    const k = this.zoom * T
    return { x: (sx - this.width / 2) / k + this.x, y: (sy - this.height / 2) / k + this.y }
  }

  toScreen(x: number, y: number) {
    const k = this.zoom * T
    return { x: (x - this.x) * k + this.width / 2, y: (y - this.y) * k + this.height / 2 }
  }

  /** Déplacement en pixels d'écran. */
  pan(dx: number, dy: number) {
    this.x += dx / (this.zoom * T)
    this.y += dy / (this.zoom * T)
  }

  /** Zoome en gardant fixe le point sous le curseur. */
  zoomAt(sx: number, sy: number, factor: number) {
    const before = this.toWorld(sx, sy)
    this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor))
    const after = this.toWorld(sx, sy)
    this.x += before.x - after.x
    this.y += before.y - after.y
  }

  clamp(w: number, h: number) {
    this.x = Math.min(w - 1, Math.max(1, this.x))
    this.y = Math.min(h - 1, Math.max(1, this.y))
  }

  /** Secousse d'une explosion, atténuée par la distance. */
  shakeFrom(x: number, y: number, strength: number) {
    const d = Math.hypot(x - this.x, y - this.y)
    if (d < 18) this.shake = Math.max(this.shake, strength * (1 - d / 18))
  }

  /** Décalage aléatoire à appliquer à cette image. */
  jitter(dt: number) {
    this.shake *= Math.exp(-dt * 9)
    return { x: (Math.random() - 0.5) * this.shake * 2, y: (Math.random() - 0.5) * this.shake * 2 }
  }
}
