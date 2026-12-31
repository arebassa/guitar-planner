import type { ContentSource } from '../model/content-source.js'
import type { Variation } from '../model/variation.entity.js'
import type { VariationState } from '../model/variation-state.js'

export interface CreateVariationData {
  source?: ContentSource
  id: string
  exerciseId: string
  name: string
  description?: string | null
  difficulty?: number | null
  bpm?: number | null
  key?: string | null
  pattern?: string | null
  fingering?: string | null
  state: VariationState
  notes?: string | null
  payload?: Record<string, unknown>
  metronomePresetId?: string | null
}

export interface UpdateVariationData {
  name?: string
  description?: string | null
  difficulty?: number | null
  bpm?: number | null
  key?: string | null
  pattern?: string | null
  fingering?: string | null
  notes?: string | null
  payload?: Record<string, unknown>
  metronomePresetId?: string | null
}

export interface VariationRepository {
  findById(id: string): Promise<Variation | null>
  findByExerciseId(exerciseId: string, includeArchived?: boolean): Promise<ReadonlyArray<Variation>>
  create(data: CreateVariationData): Promise<Variation>
  update(id: string, data: UpdateVariationData): Promise<Variation>
  archive(id: string): Promise<Variation>
  delete(id: string): Promise<void>
  hasPendingPractices(id: string): Promise<boolean>
  hasAnyPracticeHistory(id: string): Promise<boolean>
  isPinnedInTemplate(id: string): Promise<boolean>
  usesStrummingPattern(strummingPatternId: string, exerciseType?: string): Promise<boolean>
}
