export const EXERCISE_TYPE = {
  FREE: 'free',
  REPERTOIRE: 'repertoire',
  CHORD_CHANGES: 'chord_changes',
  STRUMMING: 'strumming',
  CHORD_PROGRESSION: 'chord_progression',
  FRETBOARD_NOTES: 'fretboard_notes',
  FRETBOARD_SWEEP: 'fretboard_sweep',
  SCALES: 'scales',
  DEGREE_CHANGES: 'degree_changes',
  SIGHT_READING: 'sight_reading',
  GUITAR_PRO: 'guitar_pro',
  SPIDERWALK: 'spiderwalk',
  LOOPER: 'looper',
  CAGED: 'caged',
  TRIAD_SHAPES: 'triad_shapes',
  TRIAD_CHANGES: 'triad_changes',
} as const

export type ExerciseType = (typeof EXERCISE_TYPE)[keyof typeof EXERCISE_TYPE]
