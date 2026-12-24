import type { ContentSource } from './content-source.js'
import type { ManualPriority } from './manual-priority.js'
import type { ExerciseType } from './exercise-type.js'
import type { Category } from './category.entity.js'
import type { SuccessCriterion } from './success-criterion.js'

export interface Exercise {
  readonly id: string
  readonly source: ContentSource
  readonly name: string
  readonly successCriteria: SuccessCriterion | null
  readonly difficulty: number
  readonly bpm: number | null
  readonly instructions: string | null
  readonly manualPriority: ManualPriority | null
  readonly maintenanceFrequency: string | null
  readonly fixedDuration: boolean
  readonly minDurationMinutes: number | null
  readonly maxDurationMinutes: number | null
  readonly targetDurationMinutes: number | null
  readonly bpmProgressionStep: number | null
  readonly favorite: boolean
  readonly archived: boolean
  readonly temporaryBlockUntil: Date | null
  readonly physicalIntensity: number
  readonly isWarmup: boolean
  readonly instructionsGateRecommended: boolean
  readonly metronomePresetId: string | null
  readonly type: ExerciseType
  readonly payload: Record<string, unknown>
  readonly url: string | null
  readonly categories: ReadonlyArray<Pick<Category, 'id' | 'name' | 'type'>>
  // Repertoire-specific (null when type = general)
  readonly title: string | null
  readonly artistComposer: string | null
  readonly section: string | null
  readonly pieceStatusKey: string | null
  readonly currentBpm: number | null
  readonly targetBpm: number | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export function validateExercise(difficulty: number | undefined, categoryIds: string[]): void {
  if (difficulty === undefined || difficulty === null) {
    throw new Error('Difficulty is required')
  }
  if (difficulty < 1 || difficulty > 5) {
    throw new Error('Difficulty must be between 1 and 5')
  }
  if (categoryIds.length === 0) {
    throw new Error('Exercise must belong to at least one category')
  }
}

// ADR-0068: instructionsGateRecommended is a recommendation the Exercise's
// author sets, not a hard requirement — but it can only recommend reading
// instructions that actually exist.
export function validateInstructionsGateRecommended(
  recommended: boolean | undefined,
  instructions: string | null | undefined,
): void {
  if (!recommended) return
  if (!instructions || !instructions.trim()) {
    throw new Error('instructionsGateRecommended requires non-empty instructions')
  }
}
