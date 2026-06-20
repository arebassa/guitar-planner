export interface PlannedExercise {
  id: string
  practiceId: string
  exerciseId: string | null
  variationId: string | null
  state: string
  inclusionReasonKey: string
  order: number
  plannedDurationMinutes: number
  snapshotExerciseName: string
  snapshotDifficulty: number
  snapshotBpm: number | null
  snapshotCategoryName: string | null
  snapshotSuccessCriterion: string | null
  snapshotVariationName: string | null
  snapshotVariationBpm: number | null
  snapshotVariationDifficulty: number | null
  createdAt: string
  updatedAt: string
}

export interface Practice {
  id: string
  templateId: string | null
  state: string
  type: string
  totalDurationMinutes: number
  plannedExercises: PlannedExercise[]
  regeneratedFromId: string | null
  isOutdated?: boolean
  createdAt: string
  updatedAt: string
}
