// Niveaux de l'IA : même cerveau partout, seuls l'ampleur et le rythme changent.
export interface Level {
  name: string
  /** revenu d'énergie que l'IA ne cherche pas à dépasser */
  income: number
  engineers: number
  factories: number
  army: number
  turrets: number
  /** points chauds convoités : distance à notre base, rapportée à la distance à la base ennemie */
  reach: number
  /** envoie des éclaireurs et des raids en plus de l'assaut principal */
  raids: boolean
  /** secondes entre deux réflexions */
  think: number
}

export const LEVELS: Record<number, Level> = {
  5: { name: 'Facile', income: 70, engineers: 4, factories: 1, army: 12, turrets: 2, reach: 0.6, raids: false, think: 6 },
  3: { name: 'Normal', income: 170, engineers: 5, factories: 3, army: 26, turrets: 6, reach: 0.9, raids: true, think: 3 },
  1: { name: 'Difficile', income: 1000, engineers: 14, factories: 14, army: 80, turrets: 14, reach: 1.7, raids: true, think: 1 },
}
