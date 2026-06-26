export const EXERCISE_TYPE = {
  FREE: 'free',
  REPERTOIRE: 'repertoire',
  CHORD_CHANGES: 'chord_changes',
  STRUMMING: 'strumming',
  CHORD_PROGRESSION: 'chord_progression',
  FRETBOARD_NOTES: 'fretboard_notes',
  SCALES: 'scales',
} as const

export type ExerciseType = (typeof EXERCISE_TYPE)[keyof typeof EXERCISE_TYPE]
