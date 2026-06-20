import type { PracticeTemplate } from '../model/template.entity.js'

export interface CreateBlockData {
  categoryId: string
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

export interface CreateTemplateData {
  id: string
  name: string
  description?: string | null
  totalDurationMinutes: number
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises?: number | null
  blocks: CreateBlockData[]
}

export interface UpdateTemplateData {
  name?: string
  description?: string | null
  totalDurationMinutes?: number
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  blocks?: CreateBlockData[]
}

export interface TemplateRepository {
  findById(id: string): Promise<PracticeTemplate | null>
  findAll(includeArchived?: boolean): Promise<ReadonlyArray<PracticeTemplate>>
  create(data: CreateTemplateData): Promise<PracticeTemplate>
  update(id: string, data: UpdateTemplateData): Promise<PracticeTemplate>
  archive(id: string): Promise<PracticeTemplate>
  isDefaultOptimalTemplate(id: string): Promise<boolean>
  countEligibleExercises(categoryId: string, includeSubcategories: boolean): Promise<number>
}
