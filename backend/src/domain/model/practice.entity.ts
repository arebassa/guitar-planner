export interface Execution {
  readonly id: string
  readonly plannedExerciseId: string
  readonly rating: number
  readonly actualBpm: number | null
  readonly criteriaMet: boolean | null
  readonly notes: string | null
  readonly durationSeconds: number | null
  readonly checklistResults: { text: string; met: boolean }[] | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface PracticeTimeEvent {
  readonly id: string
  readonly practiceId: string
  readonly type: string
  readonly state: string
  readonly startedAt: Date
  readonly endedAt: Date | null
  readonly createdAt: Date
}

export interface PlannedExercise {
  readonly id: string
  readonly practiceId: string
  readonly exerciseId: string | null
  readonly exerciseInstructions: string | null
  readonly exerciseInstructionsGateRecommended: boolean
  readonly variationId: string | null
  readonly state: string
  readonly inclusionReasonKey: string
  readonly order: number
  readonly plannedDurationSeconds: number
  readonly plannedDurationMode: string
  readonly snapshotExerciseName: string
  readonly snapshotDifficulty: number
  readonly snapshotBpm: number | null
  readonly snapshotCategoryName: string | null
  readonly snapshotSuccessCriteria: Record<string, unknown> | null
  readonly snapshotVariationName: string | null
  readonly snapshotVariationBpm: number | null
  readonly snapshotVariationDifficulty: number | null
  readonly snapshotExerciseType: string | null
  readonly snapshotPayload: Record<string, unknown> | null
  readonly snapshotMetronomePresetId: string | null
  readonly snapshotVariationMetronomePresetId: string | null
  readonly execution: Execution | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface ActiveRest {
  totalSeconds: number
  remainingSeconds: number
}

export interface Practice {
  activeRest?: ActiveRest | null
  readonly id: string
  readonly templateId: string | null
  readonly state: string
  readonly type: string
  readonly totalDurationMinutes: number
  readonly overallRating: number | null
  readonly notes: string | null
  readonly plannedExercises: PlannedExercise[]
  readonly regeneratedFromId: string | null
  readonly scheduledDate: Date | null
  readonly label: string | null
  readonly snapshotTemplateName: string | null
  readonly preStartCountdownSeconds: number
  readonly startedAt: Date | null
  readonly completedAt: Date | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface PracticeWithMeta extends Practice {
  readonly isOutdated: boolean
}

export interface PracticeWithDurations extends Practice {
  readonly totalSessionDuration: number
  readonly plannedRestTime: number
  readonly manualPauseTime: number
  readonly effectivePracticeDuration: number
  /** Session time so far without pauses, for the running counter. */
  activeElapsedSeconds?: number
}

export interface PaginatedResult<T> {
  readonly items: T[]
  readonly total: number
  readonly page: number
  readonly pageSize: number
}
