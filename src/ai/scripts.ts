// Plans de l'IA, portés de scripts/ais/{default,rush,tankrush}.lua de Bos Wars 2.8.
export type Strategy = 'default' | 'rush' | 'tankrush'
export type Army = Record<string, number>
export type Step =
  | ['need', string] | ['set', string, number] | ['wait', string]
  | ['guard', Army] | ['force', Army] | ['waitforce'] | ['sleep', number] | ['attack'] | ['loop']

/** Début commun à tous les plans. */
export const OPENING: Step[] = [
  ['need', 'powerplant'], ['need', 'magmapump'], ['wait', 'powerplant'], ['wait', 'magmapump'],
  ['set', 'engineer', 2], ['need', 'vault'], ['need', 'magmapump'], ['wait', 'vault'],
]
export const SCRIPTS: Record<Strategy, Step[]> = {
  default: [
    ...OPENING, ['need', 'camp'], ['wait', 'camp'], ['set', 'engineer', 3], ['guard', { assault: 2 }],
    ['need', 'powerplant'], ['need', 'magmapump'], ['need', 'magmapump'], ['need', 'vfac'], ['need', 'gturret'], ['sleep', 150],
    ['force', { assault: 5, rtank: 3 }], ['waitforce'], ['sleep', 50], ['attack'],
    ['need', 'powerplant'], ['need', 'magmapump'], ['need', 'biggunturret'], ['sleep', 50], ['need', 'magmapump'],
    ['force', { assault: 3, grenadier: 3, tank: 3, rtank: 3 }], ['waitforce'], ['attack'],
    ['loop'], ['force', { bazoo: 10, grenadier: 10, tank: 4, rtank: 4 }], ['waitforce'], ['sleep', 50], ['attack'],
  ],
  rush: [
    ...OPENING, ['need', 'camp'], ['wait', 'camp'], ['set', 'engineer', 3], ['guard', { assault: 4 }],
    ['need', 'powerplant'], ['need', 'magmapump'], ['need', 'camp'], ['sleep', 150],
    ['force', { assault: 10 }], ['waitforce'], ['sleep', 50], ['attack'],
    ['need', 'magmapump'], ['force', { assault: 20, grenadier: 8 }], ['waitforce'], ['attack'],
    ['loop'], ['force', { assault: 20, grenadier: 8, bazoo: 8 }], ['waitforce'], ['sleep', 50], ['attack'],
  ],
  tankrush: [
    ...OPENING, ['need', 'vfac'], ['wait', 'vfac'], ['set', 'engineer', 3],
    ['need', 'powerplant'], ['need', 'magmapump'], ['need', 'magmapump'], ['need', 'vfac'], ['sleep', 150],
    ['force', { tank: 1, rtank: 1 }], ['waitforce'], ['sleep', 50], ['attack'],
    ['need', 'magmapump'], ['need', 'magmapump'], ['force', { tank: 2, rtank: 2 }], ['waitforce'], ['attack'],
    ['loop'], ['force', { tank: 4, rtank: 4 }], ['waitforce'], ['sleep', 50], ['attack'],
  ],
}
