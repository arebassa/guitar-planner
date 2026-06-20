export const TIME_EVENT_TYPE = {
  MANUAL_PAUSE: 'manual_pause',
  PLANNED_REST: 'planned_rest',
} as const

export type TimeEventType = (typeof TIME_EVENT_TYPE)[keyof typeof TIME_EVENT_TYPE]
