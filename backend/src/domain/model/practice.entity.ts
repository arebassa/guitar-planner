export interface PlannedExercise {
  readonly id: string
  readonly practiceId: string
  readonly exerciseId: string | null
  readonly variationId: string | null
  readonly state: string
  readonly inclusionReasonKey: string
  readonly order: number
  readonly plannedDurationMinutes: number
  readonly snapshotExerciseName: string
  readonly snapshotDifficulty: number
  readonly snapshotBpm: number | null
  readonly snapshotCategoryName: string | null
  readonly snapshotSuccessCriterion: string | null
  readonly snapshotVariationName: string | null
  readonly snapshotVariationBpm: number | null
  readonly snapshotVariationDifficulty: number | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface Practice {
  readonly id: string
  readonly templateId: string | null
  readonly state: string
  readonly type: string
  readonly totalDurationMinutes: number
  readonly plannedExercises: PlannedExercise[]
  readonly regeneratedFromId: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface PracticeWithMeta extends Practice {
  readonly isOutdated: boolean
}
