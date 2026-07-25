export type StringState = { type: 'fret'; fret: number } | { type: 'open' } | { type: 'muted' }

export interface BarreData {
  fret: number
  fromString: number
  toString: number
}

export interface ChordFingeringData {
  version: 1
  startFret: number
  strings: StringState[]
  barre: BarreData | null
}

export type CagedShapeLetter = 'C' | 'A' | 'G' | 'E' | 'D'

export interface ChordFingering {
  readonly id: string
  readonly chordId: string
  readonly label: string
  readonly fingeringData: ChordFingeringData
  readonly cagedShape: CagedShapeLetter | null
  readonly createdAt: Date
  readonly updatedAt: Date
}
