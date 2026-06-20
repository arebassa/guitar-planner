export interface Block {
  id: string
  templateId: string
  categoryId: string
  categoryName: string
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

export interface BlockWarning {
  blockId: string
  categoryId: string
  categoryName: string
  minExercises: number
  eligibleCount: number
}

export interface BlockInput {
  categoryId: string
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}
