import type { TriadInversion, TriadStringSet } from '../model/triad-shape.entity.js'
import type {
  TriadDrill,
  TriadDrillAdvanceMode,
  TriadDrillInversionMode,
} from '../model/triad-drill.entity.js'

export interface CreateTriadDrillData {
  name: string
  scaleId: string
  selectedDegrees: number[]
  stringSets: TriadStringSet[]
  inversionMode: TriadDrillInversionMode
  inversion: TriadInversion | null
  fretFrom: number
  fretTo: number
  sequenceLength: number
  advanceMode: TriadDrillAdvanceMode
  beatsPerChord: number
}

export type UpdateTriadDrillData = Partial<CreateTriadDrillData>

export interface TriadDrillRepository {
  create(data: CreateTriadDrillData): Promise<TriadDrill>
  findAll(q?: string): Promise<TriadDrill[]>
  findById(id: string): Promise<TriadDrill | null>
  update(id: string, data: UpdateTriadDrillData): Promise<TriadDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
