export const EXERCISE_TYPE = {
  GENERAL: 'general',
  REPERTOIRE: 'repertoire',
} as const

export type ExerciseType = (typeof EXERCISE_TYPE)[keyof typeof EXERCISE_TYPE]
