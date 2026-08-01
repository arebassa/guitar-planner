import type { CategoryType } from './category'
import type { Variation } from './variation'
import type { SuccessCriterion } from './success-criterion'

export type ManualPriority = 'low' | 'normal' | 'high'

export interface ExerciseCategory {
  id: string
  name: string
  type: CategoryType
}

export interface Exercise {
  id: string
  name: string
  successCriteria: SuccessCriterion | null
  difficulty: number
  bpm: number | null
  instructions: string | null
  manualPriority: ManualPriority | null
  maintenanceFrequency: string | null
  fixedDuration: boolean
  minDurationMinutes: number | null
  maxDurationMinutes: number | null
  targetDurationMinutes: number | null
  bpmProgressionStep: number | null
  favorite: boolean
  archived: boolean
  temporaryBlockUntil: string | null
  physicalIntensity: number
  isWarmup: boolean
  instructionsGateRecommended: boolean
  metronomePresetId: string | null
  type: string
  payload: Record<string, unknown>
  url: string | null
  categories: ExerciseCategory[]
  // Repertoire-specific (null when type = general)
  title: string | null
  artistComposer: string | null
  section: string | null
  pieceStatusKey: string | null
  currentBpm: number | null
  targetBpm: number | null
  variations?: Variation[]
  createdAt: string
  updatedAt: string
}

export interface ExerciseFilters {
  categoryId?: string
  archived?: boolean
  favorite?: boolean
}
