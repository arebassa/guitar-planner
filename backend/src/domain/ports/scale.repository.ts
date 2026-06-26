import type {
  Scale,
  ScaleFingering,
  ChromaticRoot,
  ScaleType,
  ScalePosition,
} from '../model/scale.entity.js'

export interface CreateScaleData {
  root: ChromaticRoot
  scaleType: ScaleType
}

export interface UpdateScaleData {
  root?: ChromaticRoot
  scaleType?: ScaleType
}

export interface CreateScaleFingeringData {
  label: string
  order: number
  startFret: number
  fretSpan?: number
  positions: ScalePosition[]
}

export interface UpdateScaleFingeringData {
  label?: string
  order?: number
  startFret?: number
  fretSpan?: number
  positions?: ScalePosition[]
}

export interface ScaleFilterParams {
  q?: string
  root?: string[]
  scaleType?: string[]
}

export interface ScaleRepository {
  create(data: CreateScaleData): Promise<Scale>
  findAll(params?: ScaleFilterParams): Promise<Scale[]>
  findById(id: string): Promise<Scale | null>
  update(id: string, data: UpdateScaleData): Promise<Scale>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>

  addFingering(scaleId: string, data: CreateScaleFingeringData): Promise<ScaleFingering>
  updateFingering(
    scaleId: string,
    fingeringId: string,
    data: UpdateScaleFingeringData,
  ): Promise<ScaleFingering>
  deleteFingering(scaleId: string, fingeringId: string): Promise<void>
  reorderFingerings(scaleId: string, orderedIds: string[]): Promise<void>
}
