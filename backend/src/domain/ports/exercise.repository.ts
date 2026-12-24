import type { ContentSource } from '../model/content-source.js'
import type { Exercise } from '../model/exercise.entity.js'
import type { ManualPriority } from '../model/manual-priority.js'
import type { SuccessCriterion } from '../model/success-criterion.js'

export interface CreateExerciseData {
  source?: ContentSource
  id: string
  name: string
  successCriteria?: SuccessCriterion | null
  difficulty: number
  bpm?: number | null
  instructions?: string | null
  manualPriority?: ManualPriority | null
  maintenanceFrequency?: string | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  bpmProgressionStep?: number | null
  favorite?: boolean
  temporaryBlockUntil?: Date | null
  physicalIntensity?: number
  isWarmup?: boolean
  instructionsGateRecommended?: boolean
  metronomePresetId?: string | null
  type?: string
  payload?: Record<string, unknown>
  url?: string | null
  categoryIds: string[]
  title?: string | null
  artistComposer?: string | null
  section?: string | null
  pieceStatusKey?: string | null
  currentBpm?: number | null
  targetBpm?: number | null
}

export interface UpdateExerciseData {
  name?: string
  successCriteria?: SuccessCriterion | null
  difficulty?: number
  bpm?: number | null
  instructions?: string | null
  manualPriority?: ManualPriority | null
  maintenanceFrequency?: string | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  bpmProgressionStep?: number | null
  favorite?: boolean
  temporaryBlockUntil?: Date | null
  physicalIntensity?: number
  isWarmup?: boolean
  instructionsGateRecommended?: boolean
  metronomePresetId?: string | null
  payload?: Record<string, unknown>
  url?: string | null
  categoryIds?: string[]
  title?: string | null
  artistComposer?: string | null
  section?: string | null
  pieceStatusKey?: string | null
  currentBpm?: number | null
  targetBpm?: number | null
}

export interface ExerciseFilters {
  categoryId?: string
  archived?: boolean
  favorite?: boolean
}

export interface ExerciseRepository {
  findById(id: string): Promise<Exercise | null>
  findAll(filters?: ExerciseFilters): Promise<ReadonlyArray<Exercise>>
  create(data: CreateExerciseData): Promise<Exercise>
  update(id: string, data: UpdateExerciseData): Promise<Exercise>
  archive(id: string): Promise<Exercise>
  duplicate(id: string): Promise<Exercise>
  delete(id: string): Promise<void>
  hasPendingPractices(id: string): Promise<boolean>
  hasAnyPracticeHistory(id: string): Promise<boolean>
  countReferencingBlocks(id: string): Promise<number>
  hasActiveChordProgressionReferencingPattern(strummingPatternId: string): Promise<boolean>
  hasExerciseOrVariationReferencingMetronomePreset(metronomePresetId: string): Promise<boolean>
  hasActiveExerciseOrVariationReferencingChord(chordId: string): Promise<boolean>
  hasActiveExerciseOrVariationReferencingChordFingering(fingeringId: string): Promise<boolean>
}
