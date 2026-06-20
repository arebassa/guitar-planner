export const TIME_EVENT_STATE = {
  STARTED: 'started',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
  CANCELLED: 'cancelled',
} as const

export type TimeEventState = (typeof TIME_EVENT_STATE)[keyof typeof TIME_EVENT_STATE]
