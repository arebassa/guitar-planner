export const PRACTICE_TYPE = {
  NORMAL: 'normal',
  REINFORCEMENT: 'reinforcement',
  VARIABILITY: 'variability',
  OPTIMAL: 'optimal',
} as const

export type PracticeType = (typeof PRACTICE_TYPE)[keyof typeof PRACTICE_TYPE]
