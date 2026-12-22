// Valeurs reprises des scripts Lua de Bos Wars 2.8 (GPL v2+).
// Distances en cases, vitesses en pixels/cycle (32 px = 1 case, 30 cycles/s).
export type Kind = 'infantry' | 'vehicle' | 'air' | 'building' | 'neutral'
export type Missile = 'bullet' | 'rocket' | 'grenade' | 'shell' | 'bomb' | 'none'

export interface Def {
  name: string
  kind: Kind
  cost: [energy: number, magma: number]
  hp: number
  size: [w: number, h: number]
  sight: number
  armor: number
  speed: number
  radius: number
  dmg: number
  pierce: number
  range: number
  missile: Missile
  /** cycles où partent les tirs, puis durée totale du cycle d'attaque */
  shots: number[]
  period: number
  hitsLand: boolean
  hitsAir: boolean
  /** débit max de ressources par seconde (construction, entraînement, récolte) */
  rate: [energy: number, magma: number]
  produces: [energy: number, magma: number]
  stores: [energy: number, magma: number]
  radar: number
  trains: string[]
  worker: boolean
  heals: boolean
  key: string
  hint: string
}

const base: Def = {
  name: '', kind: 'neutral', cost: [0, 0], hp: 1, size: [1, 1], sight: 0, armor: 0, speed: 0, radius: 0.3,
  dmg: 0, pierce: 0, range: 0, missile: 'none', shots: [], period: 0, hitsLand: false, hitsAir: false,
  rate: [0, 0], produces: [0, 0], stores: [0, 0], radar: 0, trains: [], worker: false, heals: false, key: '', hint: '',
}
const def = (d: Partial<Def>): Def => ({ ...base, ...d })
const inf = (d: Partial<Def>) => def({ kind: 'infantry', radius: 0.28, speed: 2, ...d })
const veh = (d: Partial<Def>) => def({ kind: 'vehicle', radius: 0.5, speed: 2, ...d })
const air = (d: Partial<Def>) => def({ kind: 'air', radius: 0.7, speed: 2, ...d })
const bld = (d: Partial<Def>) => def({ kind: 'building', ...d })

export const DEFS: Record<string, Def> = {
  engineer: inf({ name: 'Ingénieur', cost: [1600, 800], hp: 30, sight: 5, armor: 1, speed: 1, rate: [40, 20], worker: true, key: 'e', hint: 'Construit, répare et récolte.' }),
  assault: inf({ name: "Soldat d'assaut", cost: [1000, 250], hp: 30, sight: 6, armor: 3, dmg: 4, range: 5, missile: 'bullet', shots: [0, 10], period: 37, hitsLand: true, hitsAir: true, key: 'a', hint: 'Peu cher. Efficace contre l’infanterie.' }),
  grenadier: inf({ name: 'Grenadier', cost: [1600, 1350], hp: 50, sight: 6, armor: 2, dmg: 15, pierce: 15, range: 5, missile: 'grenade', shots: [6], period: 163, hitsLand: true, key: 'g', hint: 'Grenades lentes mais puissantes. Cibles au sol.' }),
  bazoo: inf({ name: 'Bazooka', cost: [1500, 1000], hp: 50, sight: 7, armor: 2, dmg: 5, pierce: 15, range: 6, missile: 'rocket', shots: [2], period: 157, hitsLand: true, hitsAir: true, key: 'b', hint: 'Perce le blindage. Sol et air.' }),
  medic: inf({ name: 'Médecin', cost: [2500, 2000], hp: 25, sight: 3, armor: 1, speed: 1.33, heals: true, key: 'm', hint: 'Soigne l’infanterie proche.' }),

  harvester: veh({ name: 'Moissonneuse', cost: [3200, 1600], hp: 200, sight: 5, armor: 25, speed: 1, rate: [40, 20], worker: true, key: 'h', hint: 'Récolteuse blindée. Ne construit pas.' }),
  buggy: veh({ name: 'Buggy', cost: [2000, 500], hp: 40, sight: 7, armor: 3, dmg: 5, range: 6, missile: 'bullet', shots: [10], period: 12, hitsLand: true, radius: 0.42, key: 'b', hint: 'Cadence de tir élevée, blindage léger.' }),
  apcs: veh({ name: 'Blindé APC', cost: [4000, 2000], hp: 200, sight: 5, armor: 10, dmg: 5, pierce: 5, range: 4, missile: 'bullet', shots: [0, 8], period: 42, hitsLand: true, hitsAir: true, key: 'p', hint: 'Robuste, courte portée.' }),
  tank: veh({ name: 'Tank', cost: [8000, 5000], hp: 200, sight: 6, armor: 20, dmg: 10, pierce: 40, range: 6, missile: 'shell', shots: [10], period: 67, hitsLand: true, hitsAir: true, key: 't', hint: 'Char de bataille lourd.' }),
  rtank: veh({ name: 'Tank lance-roquettes', cost: [6000, 3000], hp: 50, sight: 7, armor: 20, dmg: 5, pierce: 30, range: 6, missile: 'rocket', shots: [4, 7], period: 68, hitsLand: true, hitsAir: true, key: 'r', hint: 'Salves de roquettes, peu de points de vie.' }),
  artil: veh({ name: 'Artillerie', cost: [10000, 10000], hp: 250, sight: 5, armor: 25, speed: 1, dmg: 10, pierce: 50, range: 8, missile: 'shell', shots: [10], period: 47, hitsLand: true, radius: 0.55, key: 'l', hint: 'Longue portée, lente. Cibles au sol.' }),

  heli: air({ name: 'Hélicoptère', cost: [5500, 2000], hp: 40, sight: 7, armor: 10, dmg: 5, pierce: 2, range: 7, missile: 'bullet', shots: [1], period: 15, hitsLand: true, hitsAir: true, key: 'h', hint: 'Éclaireur armé.' }),
  chopper: air({ name: 'Chopper', cost: [7000, 3000], hp: 50, sight: 7, armor: 20, dmg: 5, pierce: 30, range: 7, missile: 'rocket', shots: [4, 7], period: 68, hitsLand: true, hitsAir: true, key: 'c', hint: 'Hélicoptère lance-roquettes.' }),
  jet: air({ name: 'Chasseur', cost: [8000, 3000], hp: 50, sight: 7, armor: 20, speed: 4.5, dmg: 5, pierce: 30, range: 5, missile: 'rocket', shots: [1], period: 18, hitsLand: true, hitsAir: true, radius: 0.9, key: 'j', hint: 'Très rapide.' }),
  bomber: air({ name: 'Bombardier', cost: [10000, 7000], hp: 50, sight: 7, armor: 20, speed: 3, dmg: 50, pierce: 30, range: 1, missile: 'bomb', shots: [5], period: 42, hitsLand: true, radius: 1, key: 'b', hint: 'Détruit les bâtiments. Cibles au sol.' }),

  vault: bld({ name: 'Coffre-fort', cost: [7500, 3800], hp: 600, size: [6, 6], sight: 4, armor: 30, stores: [10000, 2000], rate: [40, 20], trains: ['engineer'], key: 'v', hint: 'Stocke les ressources et forme des ingénieurs.' }),
  powerplant: bld({ name: 'Centrale', cost: [900, 150], hp: 350, size: [4, 4], sight: 1, armor: 30, produces: [20, 0], key: 'p', hint: 'Produit 20 énergie/s.' }),
  nukepowerplant: bld({ name: 'Centrale nucléaire', cost: [1600, 270], hp: 350, size: [7, 5], sight: 3, armor: 15, produces: [46, 0], key: 'n', hint: 'Produit 46 énergie/s.' }),
  magmapump: bld({ name: 'Pompe à magma', cost: [800, 150], hp: 250, size: [2, 2], sight: 1, armor: 10, produces: [0, 12], key: 'm', hint: 'Produit 12 magma/s sur un point chaud, 6 sur un point faible.' }),
  camp: bld({ name: "Camp d'entraînement", cost: [4000, 1000], hp: 500, size: [7, 5], sight: 1, armor: 25, rate: [40, 20], trains: ['engineer', 'assault', 'grenadier', 'bazoo'], key: 'c', hint: 'Forme l’infanterie.' }),
  vfac: bld({ name: 'Usine de véhicules', cost: [6000, 4000], hp: 550, size: [7, 5], sight: 2, armor: 30, rate: [60, 30], trains: ['harvester', 'buggy', 'apcs', 'tank', 'rtank', 'artil'], key: 'u', hint: 'Fabrique les véhicules.' }),
  aircraftfactory: bld({ name: "Usine d'aviation", cost: [12000, 6000], hp: 500, size: [7, 6], sight: 4, armor: 30, rate: [60, 30], trains: ['heli', 'chopper', 'jet', 'bomber'], key: 'f', hint: 'Fabrique les appareils volants.' }),
  hosp: bld({ name: 'Hôpital', cost: [9000, 1500], hp: 350, size: [6, 5], sight: 2, armor: 30, rate: [20, 10], trains: ['medic'], key: 'h', hint: 'Forme des médecins.' }),
  gturret: bld({ name: 'Tourelle', cost: [4000, 500], hp: 160, size: [2, 2], sight: 6, armor: 10, dmg: 4, range: 6, missile: 'bullet', shots: [1], period: 3, hitsLand: true, hitsAir: true, key: 't', hint: 'Mitrailleuse. Sol et air.' }),
  biggunturret: bld({ name: 'Tourelle lourde', cost: [8000, 2000], hp: 260, size: [2, 2], sight: 6, armor: 10, dmg: 8, pierce: 1, range: 6, missile: 'bullet', shots: [1], period: 3, hitsLand: true, hitsAir: true, key: 'l', hint: 'Mitrailleuse lourde. Sol et air.' }),
  cannon: bld({ name: 'Canon', cost: [17000, 8500], hp: 160, size: [2, 2], sight: 6, armor: 10, dmg: 40, pierce: 16, range: 27, missile: 'shell', shots: [5], period: 192, hitsLand: true, key: 'k', hint: 'Portée énorme : associez-le à une caméra.' }),
  radar: bld({ name: 'Radar', cost: [1000, 500], hp: 5, size: [1, 1], sight: 3, armor: 0, radar: 40, key: 'r', hint: 'Révèle les ennemis sur la mini-carte.' }),
  cam: bld({ name: 'Caméra', cost: [800, 300], hp: 5, size: [1, 1], sight: 15, armor: 0, key: 'o', hint: 'Vision à 15 cases.' }),

  hotspot: def({ name: 'Point chaud', size: [2, 2], hint: 'Construisez une pompe à magma dessus.' }),
  weakhotspot: def({ name: 'Point chaud faible', size: [2, 2], hint: 'Pompe à 50 % de rendement.' }),
  tree: def({ name: 'Arbre', cost: [5000, 0], hp: 50, hint: 'Récoltable : énergie.' }),
  'rock-1': def({ name: 'Rocher', cost: [0, 5000], hp: 3000, armor: 999, hint: 'Récoltable : magma.' }),
  'rock-2': def({ name: 'Rocher', cost: [0, 4000], hp: 2500, armor: 999, hint: 'Récoltable : magma.' }),
  'rock-3': def({ name: 'Rocher', cost: [0, 3000], hp: 2500, armor: 999, hint: 'Récoltable : magma.' }),
  'rock-4': def({ name: 'Rocher', cost: [0, 2000], hp: 2500, armor: 999, hint: 'Récoltable : magma.' }),
  'rock-5': def({ name: 'Rocher', cost: [0, 1000], hp: 1500, armor: 999, hint: 'Récoltable : magma.' }),
  'rock-6': def({ name: 'Rocher', cost: [0, 1200], hp: 1500, armor: 999, hint: 'Récoltable : magma.' }),
  rocksfield: def({ name: 'Champ de roches', cost: [0, 9000], hp: 3000, size: [4, 4], armor: 999, hint: 'Récoltable : magma.' }),
}

export const BUILDABLE = [
  'powerplant', 'nukepowerplant', 'magmapump', 'vault', 'camp', 'vfac', 'aircraftfactory',
  'hosp', 'gturret', 'biggunturret', 'cannon', 'radar', 'cam',
]
