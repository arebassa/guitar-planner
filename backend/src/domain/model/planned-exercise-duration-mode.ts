export const PLANNED_EXERCISE_DURATION_MODE = {
  TIMED: 'timed',
  INDEFINITE: 'indefinite',
} as const

export type PlannedExerciseDurationMode =
  (typeof PLANNED_EXERCISE_DURATION_MODE)[keyof typeof PLANNED_EXERCISE_DURATION_MODE]
