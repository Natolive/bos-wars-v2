// Toutes les cartes jouables : les nouvelles, puis celles de Bos Wars 2.8.
import type { MapData } from '../sim/types.ts'
import classics from './classic-maps.json' with { type: 'json' }
import { MAPS } from './maps.ts'

/** Forme compacte produite par tools/convert-maps.mjs. */
interface Classic { title: string; blurb: string; biome: string; scenario?: true; w: number; h: number; tiles: string; units: Record<string, number[]>; stored: [number, number][] }

/** `scenario` : prévue pour un joueur seul, avec des forces inégales. `biome` : ambiance empruntée à une autre carte. */
export interface MapEntry { blurb: string; data: MapData; old?: boolean; scenario?: boolean; biome: string }

function unpack({ title, w, h, tiles, units, stored }: Classic): MapData {
  return {
    title, w, h, stored,
    tiles: tiles.replace(/(\d+)(.)/g, (_, n, t) => t.repeat(Number(n))),
    units: Object.entries(units).flatMap(([key, at]) => {
      const [owner, type] = key.split('/')
      return Array.from({ length: at.length / 2 }, (_, i): MapData['units'][number] => [type, Number(owner), at[i * 2], at[i * 2 + 1]])
    }),
  }
}

export const CATALOG: Record<string, MapEntry> = {
  ...Object.fromEntries(Object.entries(MAPS).map(([id, map]) => [id, { ...map, biome: id }])),
  ...Object.fromEntries(Object.entries(classics as unknown as Record<string, Classic>).map(([id, c]) => [id, { data: unpack(c), old: true, blurb: c.blurb, scenario: c.scenario, biome: c.biome }])),
}

/** Centre de la base de chaque joueur : son coffre, ou à défaut sa première unité. */
export function basesOf({ units, stored }: MapData) {
  return stored.map((_, player) => {
    const mine = units.filter(u => u[1] === player), vault = mine.find(u => u[0] === 'vault'), [, , x, y] = vault ?? mine[0]
    return vault ? { x: x + 3, y: y + 3 } : { x, y }
  })
}
