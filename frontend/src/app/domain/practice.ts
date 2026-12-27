export interface SuccessCriterionPayload {
  version: 1
  type: 'free' | 'bpm_target' | 'repetitions' | 'consecutive_repetitions' | 'checklist'
  content?: string
  bpm?: number
  count?: number
  items?: string[]
}

export interface Execution {
  id: string
  plannedExerciseId: string
  rating: number
  actualBpm: number | null
  criteriaMet: boolean | null
  notes: string | null
  durationSeconds: number | null
  checklistResults: { text: string; met: boolean }[] | null
  createdAt: string
  updatedAt: string
}

export interface PlannedExercise {
  id: string
  practiceId: string
  exerciseId: string | null
  exerciseInstructions: string | null
  exerciseInstructionsGateRecommended: boolean
  variationId: string | null
  state: string
  inclusionReasonKey: string
  order: number
  plannedDurationSeconds: number
  plannedDurationMode: 'timed' | 'indefinite'
  snapshotExerciseName: string
  snapshotDifficulty: number
  snapshotBpm: number | null
  snapshotCategoryName: string | null
  snapshotSuccessCriteria: SuccessCriterionPayload | null
  snapshotVariationName: string | null
  snapshotVariationBpm: number | null
  snapshotVariationDifficulty: number | null
  snapshotExerciseType: string | null
  snapshotPayload: Record<string, unknown> | null
  snapshotMetronomePresetId: string | null
  snapshotVariationMetronomePresetId: string | null
  execution: Execution | null
  createdAt: string
  updatedAt: string
}

export interface Practice {
  /** Session time so far without pauses, and the rest still running (ADR-0084). */
  activeElapsedSeconds?: number
  activeRest?: { totalSeconds: number; remainingSeconds: number } | null
  id: string
  templateId: string | null
  state: string
  type: string
  totalDurationMinutes: number
  overallRating: number | null
  notes: string | null
  plannedExercises: PlannedExercise[]
  regeneratedFromId: string | null
  scheduledDate: string | null
  label: string | null
  snapshotTemplateName: string | null
  preStartCountdownSeconds: number
  startedAt: string | null
  completedAt: string | null
  isOutdated?: boolean
  createdAt: string
  updatedAt: string
}

export interface PracticeHistoryItem extends Practice {
  totalSessionDuration: number
  plannedRestTime: number
  manualPauseTime: number
  effectivePracticeDuration: number
}

export interface PaginatedHistory {
  items: PracticeHistoryItem[]
  total: number
  page: number
  pageSize: number
}
