export const PROGRESSION_TYPE = {
  INCREASE_BPM: 'increase_bpm',
  INCREASE_DIFFICULTY: 'increase_difficulty',
  NEW_VARIATION: 'new_variation',
} as const

export type ProgressionType = (typeof PROGRESSION_TYPE)[keyof typeof PROGRESSION_TYPE]
