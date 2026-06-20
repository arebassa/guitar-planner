export const PROGRESSION_STATE = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  POSTPONED: 'postponed',
} as const

export type ProgressionState = (typeof PROGRESSION_STATE)[keyof typeof PROGRESSION_STATE]
