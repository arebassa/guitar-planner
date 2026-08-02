import type { ChordProgression, ChordRef } from '../model/chord-progression.entity.js'

export interface CreateChordProgressionData {
  name: string
  chords: ChordRef[]
  key?: string | null
}

export interface UpdateChordProgressionData {
  name?: string
  chords?: ChordRef[]
  key?: string | null
}

export interface ChordProgressionRepository {
  create(data: CreateChordProgressionData): Promise<ChordProgression>
  findAll(): Promise<ChordProgression[]>
  findById(id: string): Promise<ChordProgression | null>
  update(id: string, data: UpdateChordProgressionData): Promise<ChordProgression>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
