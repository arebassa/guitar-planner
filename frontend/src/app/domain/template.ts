export type BlockMode = 'category' | 'pinned'
export type BlockDurationMode = 'percent' | 'fixed'

export interface Block {
  id: string
  templateId: string
  mode: BlockMode
  categoryId: string | null
  categoryName: string | null
  exerciseId: string | null
  exerciseName: string | null
  variationId: string | null
  variationName: string | null
  durationMode: BlockDurationMode
  durationPercent: number | null
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
  createdAt: string
  updatedAt: string
}

export interface PracticeTemplate {
  id: string
  name: string
  description: string | null
  totalDurationMinutes: number
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises: number | null
  longRestDurationSeconds: number | null
  preStartCountdownSeconds: number
  archived: boolean
  blocks: Block[]
  createdAt: string
  updatedAt: string
}

export type BlockWarning =
  | {
      kind: 'category'
      blockId: string
      categoryId: string
      categoryName: string
      minExercises: number
      eligibleCount: number
    }
  | {
      kind: 'pinned'
      blockId: string
      exerciseId: string
      exerciseName: string
      reason: 'archived' | 'temporarily_blocked' | 'variation_unavailable'
    }

export interface BlockInput {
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
