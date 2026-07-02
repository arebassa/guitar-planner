export type BlockMode = 'category' | 'pinned'

export interface Block {
  id: string
  templateId: string
  mode: BlockMode
  categoryId: string | null
  categoryName: string | null
  exerciseId: string | null
  exerciseName: string | null
  durationPercent: number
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
      reason: 'archived' | 'temporarily_blocked'
    }

export interface BlockInput {
  mode: BlockMode
  categoryId: string | null
  exerciseId: string | null
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}
