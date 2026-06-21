export interface ChordRef {
  chordId: string
  fingeringId: string | null
}

export interface ChordProgression {
  id: string
  name: string
  chords: ChordRef[]
  key: string | null
  createdAt: string
  updatedAt: string
}
