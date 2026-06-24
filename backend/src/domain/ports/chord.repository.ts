import type { Chord } from '../model/chord.entity.js'

export interface CreateChordData {
  name: string
  root?: string | null
  quality?: string | null
  difficulty?: number | null
  tags?: string[]
}

export interface UpdateChordData {
  name?: string
  root?: string | null
  quality?: string | null
  difficulty?: number | null
  tags?: string[]
}

export interface ChordRepository {
  create(data: CreateChordData): Promise<Chord>
  findAll(query?: string): Promise<Chord[]>
  findById(id: string): Promise<Chord | null>
  findAllTags(): Promise<string[]>
  update(id: string, data: UpdateChordData): Promise<Chord>
  delete(id: string): Promise<void>
}
