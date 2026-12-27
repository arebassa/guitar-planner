import type { ContentSource } from '../model/content-source.js'
import type { PracticeTemplate, BlockDurationMode, BlockMode } from '../model/template.entity.js'

export interface CreateBlockData {
  mode: BlockMode
  categoryId: string | null
  exerciseId: string | null
  variationId: string | null
  durationMode: BlockDurationMode
  durationPercent: number | null
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

export interface PinnedExerciseStatus {
  name: string
  archived: boolean
  temporaryBlockUntil: Date | null
}

export interface CreateTemplateData {
  source?: ContentSource
  id: string
  name: string
  description?: string | null
  totalDurationMinutes: number
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises?: number | null
  longRestDurationSeconds?: number | null
  preStartCountdownSeconds: number
  blocks: CreateBlockData[]
}

export interface UpdateTemplateData {
  name?: string
  description?: string | null
  totalDurationMinutes?: number
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  longRestDurationSeconds?: number | null
  preStartCountdownSeconds?: number
  blocks?: CreateBlockData[]
}

export interface TemplateRepository {
  findById(id: string): Promise<PracticeTemplate | null>
  findAll(includeArchived?: boolean): Promise<ReadonlyArray<PracticeTemplate>>
  create(data: CreateTemplateData): Promise<PracticeTemplate>
  update(id: string, data: UpdateTemplateData): Promise<PracticeTemplate>
  archive(id: string): Promise<PracticeTemplate>
  delete(id: string): Promise<void>
  hasAnyPractice(id: string): Promise<boolean>
  isDefaultOptimalTemplate(id: string): Promise<boolean>
  countEligibleExercises(categoryId: string, includeSubcategories: boolean): Promise<number>
  getPinnedExerciseStatus(exerciseId: string): Promise<PinnedExerciseStatus | null>
}
