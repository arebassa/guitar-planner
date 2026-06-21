export const EXERCISE_TYPE = {
  FREE: 'free',
  REPERTOIRE: 'repertoire',
  CHORD_CHANGES: 'chord_changes',
  STRUMMING: 'strumming',
} as const

export type ExerciseType = (typeof EXERCISE_TYPE)[keyof typeof EXERCISE_TYPE]
