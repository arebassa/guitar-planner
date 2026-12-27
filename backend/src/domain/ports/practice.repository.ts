import type {
  Practice,
  PracticeWithMeta,
  PracticeWithDurations,
  PaginatedResult,
} from '../model/practice.entity.js'
import type { SuccessCriterion } from '../model/success-criterion.js'

export interface ExerciseForScoring {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly payload: Record<string, unknown>
  readonly difficulty: number
  readonly bpm: number | null
  readonly manualPriority: string | null
  readonly temporaryBlockUntil: Date | null
  readonly physicalIntensity: number
  readonly isWarmup: boolean
  readonly metronomePresetId: string | null
  readonly acceptedVariation: {
    readonly id: string
    readonly name: string
    readonly difficulty: number | null
    readonly bpm: number | null
    readonly metronomePresetId: string | null
    readonly payload?: Record<string, unknown>
  } | null
  readonly successCriteria: SuccessCriterion | null
}

export interface ExerciseHistory {
  readonly daysSinceLastPractice: number | null
  readonly lastRating: number | null
  readonly practiceCount: number
  readonly hasUnmetCriteria: boolean
}

/** An Exercise loaded for a pinned block (ADR-0035): scoring fields plus the
 *  data needed to decide whether to include it and to build its snapshot. */
export interface PinnedExercise extends ExerciseForScoring {
  readonly archived: boolean
  readonly categoryName: string | null
}

/** The Variation a pinned block asks for, already checked to be usable (ADR-0075). */
export type PinnedVariation = NonNullable<ExerciseForScoring['acceptedVariation']>

export interface CreatePlannedExerciseData {
  exerciseId: string | null
  variationId: string | null
  inclusionReasonKey: string
  order: number
  plannedDurationSeconds: number
  plannedDurationMode: string // PlannedExerciseDurationMode: timed | indefinite (ADR-0067)
  snapshotExerciseName: string
  snapshotDifficulty: number
  snapshotBpm: number | null
  snapshotCategoryName: string | null
  snapshotSuccessCriteria: SuccessCriterion | null
  snapshotVariationName: string | null
  snapshotVariationBpm: number | null
  snapshotVariationDifficulty: number | null
  snapshotPhysicalIntensity?: number
  snapshotIsWarmup?: boolean
  snapshotExerciseType?: string
  snapshotPayload?: Record<string, unknown>
  snapshotMetronomePresetId: string | null
  snapshotVariationMetronomePresetId: string | null
}

export interface CreatePracticeData {
  id: string
  templateId: string | null
  type: string
  totalDurationMinutes: number
  regeneratedFromId?: string | null
  scheduledDate?: Date | null
  label?: string | null
  snapshotTemplateName?: string | null
  plannedExercises: CreatePlannedExerciseData[]
  // ADR-0067 — Quick Practice creates a Practice directly in_progress,
  // skipping StartPractice's "only one active Practice" check entirely.
  // Omitted (undefined) preserves the existing GeneratePractice behavior:
  // state 'pending', startedAt null.
  state?: string
  startedAt?: Date | null
  // Quick Practice only (ADR-0067) — see Practice.preStartCountdownSeconds.
  // Omitted preserves the default (0) for Template-generated Practices,
  // which ignore this column and read the Template's own value instead.
  preStartCountdownSeconds?: number
}

export interface UpdateScheduleData {
  scheduledDate: Date | null
  label: string | null
}

export interface PracticeRepository {
  getCategoryDescendantIds(rootId: string): Promise<string[]>
  findEligibleExercises(categoryIds: string[]): Promise<ExerciseForScoring[]>
  findExerciseForPinning(exerciseId: string): Promise<PinnedExercise | null>
  /** `null` when the Variation is not an accepted, non-archived one of that Exercise. */
  findPinnedVariation(exerciseId: string, variationId: string): Promise<PinnedVariation | null>
  getExerciseHistories(exerciseIds: string[]): Promise<Map<string, ExerciseHistory>>
  getRecentlyPracticedIds(count: number): Promise<string[]>
  create(data: CreatePracticeData): Promise<Practice>
  findPending(): Promise<PracticeWithMeta[]>
  findByDate(date: Date): Promise<PracticeWithMeta[]>
  findUnscheduled(): Promise<PracticeWithMeta[]>
  findById(id: string): Promise<Practice | null>
  /** In one transaction: every one is stored, or none. */
  createMany(data: CreatePracticeData[]): Promise<Practice[]>
  findHistory(page: number, pageSize: number): Promise<PaginatedResult<PracticeWithDurations>>
  discard(id: string): Promise<void>
  updateSchedule(id: string, data: UpdateScheduleData): Promise<Practice>
  getDistinctLabels(): Promise<string[]>
  countPendingByRange(from: Date, to: Date, weekdays: number[]): Promise<number>
  discardPendingByRange(from: Date, to: Date, weekdays: number[]): Promise<void>
}
