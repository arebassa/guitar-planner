export interface ChordRef {
  chordId: string
  fingeringId: string | null
}

export interface ChordProgression {
  readonly id: string
  readonly name: string
  readonly chords: ChordRef[]
  readonly key: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}
