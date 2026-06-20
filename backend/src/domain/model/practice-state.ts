export const PRACTICE_STATE = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  PARTIALLY_COMPLETED: 'partially_completed',
} as const

export type PracticeState = (typeof PRACTICE_STATE)[keyof typeof PRACTICE_STATE]
