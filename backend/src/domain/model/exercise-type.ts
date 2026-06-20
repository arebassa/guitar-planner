export const EXERCISE_TYPE = {
  FREE: 'free',
  REPERTOIRE: 'repertoire',
} as const

export type ExerciseType = (typeof EXERCISE_TYPE)[keyof typeof EXERCISE_TYPE]
