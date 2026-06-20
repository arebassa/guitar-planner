export const PLANNED_EXERCISE_STATE = {
  PENDING: 'pending',
  PERFORMED: 'performed',
  SKIPPED: 'skipped',
  NOT_PERFORMED: 'not_performed',
} as const

export type PlannedExerciseState =
  (typeof PLANNED_EXERCISE_STATE)[keyof typeof PLANNED_EXERCISE_STATE]
