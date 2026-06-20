export const MANUAL_PRIORITY = {
  LOW: 'low',
  NORMAL: 'normal',
  HIGH: 'high',
} as const

export type ManualPriority = (typeof MANUAL_PRIORITY)[keyof typeof MANUAL_PRIORITY]
