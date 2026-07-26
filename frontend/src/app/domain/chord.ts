import { CagedShapeLetter } from './chord-fingering'

export interface Chord {
  id: string
  name: string
  root: string | null
  quality: string | null
  difficulty: number | null
  tags: string[]
  fingeringsCount: number
  cagedShapesCovered: CagedShapeLetter[]
}

export interface CreateChordPayload {
  name: string
  root?: string | null
  quality?: string | null
  difficulty?: number | null
  tags?: string[]
}

export interface UpdateChordPayload {
  name?: string
  root?: string | null
  quality?: string | null
  difficulty?: number | null
  tags?: string[]
}
