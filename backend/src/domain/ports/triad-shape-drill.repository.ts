import type { ChromaticNote } from '../model/fretboard-drill.entity.js'
import type { TriadInversion, TriadQuality, TriadStringSet } from '../model/triad-shape.entity.js'
import type { TriadShapeDrill, TriadShapeDrillTimer } from '../model/triad-shape-drill.entity.js'

export interface CreateTriadShapeDrillData {
  name: string
  roots: ChromaticNote[]
  qualities: TriadQuality[]
  stringSets: TriadStringSet[]
  inversions: TriadInversion[]
  fretFrom: number
  fretTo: number
  sequenceLength: number
  timer: TriadShapeDrillTimer
  beatsPerShape: number
}

export type UpdateTriadShapeDrillData = Partial<CreateTriadShapeDrillData>

export interface TriadShapeDrillRepository {
  create(data: CreateTriadShapeDrillData): Promise<TriadShapeDrill>
  findAll(q?: string): Promise<TriadShapeDrill[]>
  findById(id: string): Promise<TriadShapeDrill | null>
  update(id: string, data: UpdateTriadShapeDrillData): Promise<TriadShapeDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
