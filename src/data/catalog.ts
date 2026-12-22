// Toutes les cartes jouables : les nouvelles, puis les classiques converties.
import type { MapData } from '../sim/types.ts'
import classics from './classic-maps.json'
import { MAPS } from './maps.ts'

export interface MapEntry { blurb: string; data: MapData; old?: boolean }

const old = Object.entries(classics as unknown as Record<string, MapData>)
export const CATALOG: Record<string, MapEntry> = {
  ...MAPS,
  ...Object.fromEntries(old.map(([id, data]) => [id, { data, old: true, blurb: 'Carte classique de Bos Wars 2.8.' }])),
}
