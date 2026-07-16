import type {
  SpiderwalkDrill,
  SpiderwalkStep,
  ExecutionTechnique,
} from '../model/spiderwalk-drill.entity.js'

export interface CreateSpiderwalkDrillData {
  name: string
  defaultTechnique: ExecutionTechnique
  steps: SpiderwalkStep[]
}

export type UpdateSpiderwalkDrillData = Partial<CreateSpiderwalkDrillData>

export interface SpiderwalkDrillRepository {
  create(data: CreateSpiderwalkDrillData): Promise<SpiderwalkDrill>
  findAll(q?: string): Promise<SpiderwalkDrill[]>
  findById(id: string): Promise<SpiderwalkDrill | null>
  update(id: string, data: UpdateSpiderwalkDrillData): Promise<SpiderwalkDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
