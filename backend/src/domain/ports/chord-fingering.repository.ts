import type { ChordFingering, ChordFingeringData } from '../model/chord-fingering.entity.js'

export interface CreateChordFingeringInput {
  chordId: string
  label: string
  fingeringData: ChordFingeringData
}

export interface UpdateChordFingeringInput {
  label?: string
  fingeringData?: ChordFingeringData
}

export interface ChordFingeringRepository {
  findByChordId(chordId: string): Promise<ChordFingering[]>
  findById(id: string): Promise<ChordFingering | null>
  create(data: CreateChordFingeringInput): Promise<ChordFingering>
  update(id: string, data: UpdateChordFingeringInput): Promise<ChordFingering>
  delete(id: string): Promise<void>
}
