import type { SweepDrill, SweepTimer } from '../model/sweep-drill.entity.js'
import type { ChromaticNote } from '../model/fretboard-drill.entity.js'

export interface CreateSweepDrillData {
  name: string
  allowedNotes: ChromaticNote[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: SweepTimer
  noteCount: number | null
}

export type UpdateSweepDrillData = Partial<CreateSweepDrillData>

export interface SweepDrillRepository {
  create(data: CreateSweepDrillData): Promise<SweepDrill>
  findAll(q?: string): Promise<SweepDrill[]>
  findById(id: string): Promise<SweepDrill | null>
  update(id: string, data: UpdateSweepDrillData): Promise<SweepDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
