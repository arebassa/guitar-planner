import type { DegreesDrill, AdvanceMode } from '../model/degrees-drill.entity.js'

export interface CreateDegreesDrillData {
  name: string
  scaleId: string
  selectedDegrees: number[]
  sequenceLength: number
  advanceMode: AdvanceMode
  beatsPerChord: number
}

export type UpdateDegreesDrillData = Partial<CreateDegreesDrillData>

export interface DegreesDrillRepository {
  create(data: CreateDegreesDrillData): Promise<DegreesDrill>
  findAll(q?: string): Promise<DegreesDrill[]>
  findById(id: string): Promise<DegreesDrill | null>
  update(id: string, data: UpdateDegreesDrillData): Promise<DegreesDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
