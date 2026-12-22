// Brouillard de guerre : une case par pixel, agrandie et floutée pour des bords doux.
import { Sprite, type Texture } from 'pixi.js'
import { canvas } from '../art/canvas.ts'
import type { Sim } from '../sim/sim.ts'
import { ME } from './side.ts'
import { T, texture } from './textures.ts'

const SCALE = 6

export class Fog {
  readonly sprite: Sprite
  private sim: Sim
  private small: CanvasRenderingContext2D
  private big: CanvasRenderingContext2D
  private img: ImageData
  private texture: Texture
  /** opacité courante de chaque case, pour des transitions progressives */
  private level: Float32Array

  constructor(sim: Sim) {
    this.sim = sim
    this.small = canvas(sim.w, sim.h)[1]
    this.big = canvas(sim.w * SCALE, sim.h * SCALE)[1]
    this.img = this.small.createImageData(sim.w, sim.h)
    this.level = new Float32Array(sim.w * sim.h).fill(1)
    this.texture = texture(this.big.canvas, false)
    this.sprite = new Sprite(this.texture)
    this.sprite.width = sim.w * T
    this.sprite.height = sim.h * T
    this.update(1)
  }

  /** `rate` : part du chemin parcouru vers l'opacité voulue. */
  update(rate = 0.16) {
    const { small, big, img, level } = this, p = this.sim.players[ME]
    for (let i = 0; i < level.length; i++) {
      const goal = p.visible[i] ? 0 : p.explored[i] ? 0.5 : 1; level[i] += (goal - level[i]) * rate
      img.data[i * 4] = 5; img.data[i * 4 + 1] = 9; img.data[i * 4 + 2] = 15; img.data[i * 4 + 3] = level[i] * 255
    }
    small.putImageData(img, 0, 0)
    const { width: W, height: H } = big.canvas
    big.clearRect(0, 0, W, H); big.imageSmoothingEnabled = true; big.imageSmoothingQuality = 'high'; big.filter = 'blur(3px)'; big.drawImage(small.canvas, 0, 0, W, H); big.filter = 'none'
    this.texture.source.update()
  }
}
