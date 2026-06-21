import type { Chord } from '../model/chord.entity.js'

export interface CreateChordData {
  name: string
}

export interface UpdateChordData {
  name?: string
}

export interface ChordRepository {
  create(data: CreateChordData): Promise<Chord>
  findAll(query?: string): Promise<Chord[]>
  findById(id: string): Promise<Chord | null>
  update(id: string, data: UpdateChordData): Promise<Chord>
  delete(id: string): Promise<void>
}
